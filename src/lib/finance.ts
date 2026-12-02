// SSOT untuk semua rumus uang. UI dan API memanggil fungsi di sini, tidak menghitung sendiri.
// Semua nilai uang diproses sebagai number (Rupiah, dua desimal), dibulatkan ke bawah
// di langkah terakhir agar tidak pernah membayar lebih dari yang dihitung.

import {
  BUDGET_AUTO_PAUSE_RATIO,
  VIEWS_PER_CPM_UNIT,
} from "@/lib/constants";

export type Money = number;

/** Pembulatan uang ke 2 desimal ke bawah. */
export function roundMoney(value: number): Money {
  if (!Number.isFinite(value)) return 0;
  return Math.floor(value * 100) / 100;
}

const idrFormatter = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  maximumFractionDigits: 0,
});

const intFormatter = new Intl.NumberFormat("id-ID");

export function formatIDR(value: number | string): string {
  const n = typeof value === "string" ? Number(value) : value;
  return idrFormatter.format(Number.isFinite(n) ? n : 0);
}

const ratePerViewFormatter = new Intl.NumberFormat("id-ID", {
  style: "currency",
  currency: "IDR",
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

/** Tarif per 1 view dari tarif per 1.000 views (CPM). Contoh: 15000 -> "Rp 15", 12500 -> "Rp 12,5". Hanya tampilan. */
export function formatRatePerView(cpmRate: number): string {
  const perView = Number.isFinite(cpmRate) ? cpmRate / VIEWS_PER_CPM_UNIT : 0;
  return ratePerViewFormatter.format(perView);
}

export function formatInt(value: number): string {
  return intFormatter.format(Number.isFinite(value) ? value : 0);
}

/**
 * Views yang bisa dibayar sejak pembayaran terakhir.
 * Di bawah ambang minimum, tidak ada yang dibayar (return 0).
 * Jika kampanye punya batas views per video, views di atas batas itu tidak dihitung
 * (tetap tercatat sebagai views video, hanya tidak dibayar).
 */
export function computeBillableDelta(params: {
  latestViews: number;
  paidViews: number;
  minViewsThreshold: number;
  maxViewsPerVideo?: number | null;
}): number {
  const { latestViews, paidViews, minViewsThreshold, maxViewsPerVideo } = params;
  if (latestViews < minViewsThreshold) return 0;
  const countable =
    maxViewsPerVideo != null && maxViewsPerVideo > 0 ? Math.min(latestViews, maxViewsPerVideo) : latestViews;
  return Math.max(0, countable - paidViews);
}

/** rawEarnings = (billableDelta / 1000) * cpmRate */
export function computeRawEarnings(billableDelta: number, cpmRate: number): Money {
  if (billableDelta <= 0 || cpmRate <= 0) return 0;
  return roundMoney((billableDelta / VIEWS_PER_CPM_UNIT) * cpmRate);
}

/**
 * Batasi pendapatan oleh cap per video dan sisa budget kampanye.
 * `earnedSoFar` = totalEarned submission saat ini.
 */
export function applyEarningCaps(params: {
  rawEarnings: number;
  earnedSoFar: number;
  maxEarnPerVideo: number | null;
  campaignTotalBudget: number;
  campaignUsedBudget: number;
}): Money {
  const { rawEarnings, earnedSoFar, maxEarnPerVideo, campaignTotalBudget, campaignUsedBudget } = params;

  let capped = Math.max(0, rawEarnings);

  if (maxEarnPerVideo !== null && maxEarnPerVideo >= 0) {
    capped = Math.min(capped, Math.max(0, maxEarnPerVideo - earnedSoFar));
  }

  const remainingBudget = Math.max(0, campaignTotalBudget - campaignUsedBudget);
  capped = Math.min(capped, remainingBudget);

  return roundMoney(capped);
}

/**
 * Hitung satu pembacaan views dari awal sampai akhir: views yang dibayar, pendapatan mentah,
 * dan pendapatan setelah dibatasi cap. SSOT: dipakai saat mencatat (applyViewUpdate) dan saat
 * memperkirakan pendapatan untuk antrean persetujuan, sehingga angkanya selalu sama.
 */
export function computeViewEarnings(params: {
  latestViews: number;
  paidViews: number;
  earnedSoFar: number;
  cpmRate: number;
  minViewsThreshold: number;
  maxEarnPerVideo: number | null;
  /** Batas views yang dibayar per video. Kosong atau null = tanpa batas. */
  maxViewsPerVideo?: number | null;
  campaignTotalBudget: number;
  campaignUsedBudget: number;
  campaignActive: boolean;
}): { billable: number; raw: Money; earnings: Money; paidDelta: number } {
  const { latestViews, paidViews, cpmRate, campaignActive } = params;

  const billable = computeBillableDelta({
    latestViews,
    paidViews,
    minViewsThreshold: params.minViewsThreshold,
    maxViewsPerVideo: params.maxViewsPerVideo,
  });
  const raw = computeRawEarnings(billable, cpmRate);

  const earnings = campaignActive
    ? applyEarningCaps({
        rawEarnings: raw,
        earnedSoFar: params.earnedSoFar,
        maxEarnPerVideo: params.maxEarnPerVideo,
        campaignTotalBudget: params.campaignTotalBudget,
        campaignUsedBudget: params.campaignUsedBudget,
      })
    : 0;

  // Jika cap memotong pendapatan, hanya views yang setara dengan uang yang dibayar yang dianggap terpakai.
  // Sisanya tetap "belum dibayar" dan bisa muncul lagi kalau budget ditambah.
  let paidDelta = 0;
  if (campaignActive) {
    if (earnings >= raw) paidDelta = billable;
    else if (cpmRate > 0) paidDelta = Math.min(billable, Math.floor((earnings * VIEWS_PER_CPM_UNIT) / cpmRate));
    else paidDelta = billable;
  }

  return { billable, raw, earnings, paidDelta };
}

/** Apakah kampanye harus dijeda karena budget hampir habis. */
export function shouldPauseForBudget(params: {
  totalBudget: number;
  usedBudget: number;
}): boolean {
  const { totalBudget, usedBudget } = params;
  if (totalBudget <= 0) return true;
  return usedBudget >= totalBudget * BUDGET_AUTO_PAUSE_RATIO;
}

/** Penarikan: bersih = jumlah diminta - biaya admin, tidak boleh negatif. */
export function computeNetTransfer(amountRequested: number, adminFee: number): Money {
  return roundMoney(Math.max(0, amountRequested - adminFee));
}

/**
 * Total ledger = SUM(WalletLedger.amount) untuk user.
 * Saldo tersedia = total ledger dikurangi dana yang ditahan untuk penarikan PENDING (lihat getBalance di services/wallet).
 * Ledger bersifat append-only, jadi fungsi ini hanya menjumlahkan.
 */
export function sumLedger(amounts: number[]): Money {
  return roundMoney(amounts.reduce((acc, a) => acc + a, 0));
}

/** Dana yang sudah ditransfer admin dicatat di ledger sebagai WITHDRAW_DEBIT (amount negatif). */
export function withdrawDebitAmount(amountRequested: number): Money {
  return -roundMoney(Math.abs(amountRequested));
}
