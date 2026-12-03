import "server-only";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { paginate } from "@/lib/pagination";
import { ServiceError } from "@/lib/errors";
import { computeNetTransfer, roundMoney } from "@/lib/finance";
import {
  cutoffTimestampOf,
  isClosablePeriod,
  isPeriodKey,
  payoutDateAt,
  periodKeyOf,
  periodLabel,
  periodRange,
  previousPeriodKey,
  scheduledPayoutDate,
  shiftPeriodKey,
} from "@/lib/period";
import type { SettlementPeriodStatus } from "@/lib/constants";
import { getPlatformConfig } from "@/services/platformConfig";
import { notifyMonthlySettlement } from "@/services/notifications";
import { getBalance, getHeldAmounts, type BankSnapshot } from "@/services/wallet";

/**
 * Tutup buku bulanan + Auto-Payout kolektif.
 *
 * Aturan:
 * - Views yang disetujui untuk kampanye MONTHLY tetap memotong budget saat itu juga, tetapi dicatat UNSETTLED.
 * - Tanggal tutup buku bisa dikonfigurasi admin (PlatformConfig.cutoffDayOfMonth, default tanggal 20 pukul 23:59 WIB).
 * - Saat tutup buku berjalan (via cron otomatis atau tombol admin):
 *   1. Fase 1: Pendapatan UNSETTLED periode tersebut dipindah ke saldo (WalletLedger MONTHLY_CREDIT)
 *      dan dicatat sebagai MonthlySettlement + MonthlySettlementItem per kampanye.
 *   2. Fase 2: Setiap clipper dengan saldo tersedia >= minWithdrawAmount dan rekening sudah terisi
 *      otomatis dibuatkan satu PayoutRequest (PENDING). Dananya ditahan (tidak masuk saldo tersedia);
 *      WalletLedger WITHDRAW_DEBIT baru dicatat saat admin menandai transfer selesai.
 *      Saldo < minWithdrawAmount atau tanpa rekening otomatis rollover di dompet ke periode berikutnya.
 * - Setiap clipper diproses dalam transaksinya sendiri (FOR UPDATE) dan idempoten jika diulang.
 */

const toCents = (v: unknown) => Math.round(Number(v ?? 0) * 100);
const fromCents = (c: number) => roundMoney(c / 100);

// Kunci sederhana per periode di dalam proses agar cron dan klik admin tidak berjalan bersamaan.
const activeClosures = new Set<string>();

export type AccruedCampaign = { campaignId: string; title: string; submissions: number; views: number; amount: number };
export type AccruedSummary = {
  total: number;
  views: number;
  byPeriod: Array<{ periodKey: string; amount: number }>;
  byCampaign: AccruedCampaign[];
};

async function campaignTitles(ids: string[]): Promise<Map<string, string>> {
  if (ids.length === 0) return new Map();
  const rows = await prisma.campaign.findMany({ where: { id: { in: ids } }, select: { id: true, title: true } });
  return new Map(rows.map((r) => [r.id, r.title]));
}

/** Pendapatan clipper yang menunggu tutup buku, dengan rincian per kampanye dan per periode. */
export async function getAccrued(clipperId: string): Promise<AccruedSummary> {
  const [periodRows, campaignRows] = await Promise.all([
    prisma.$queryRaw<Array<{ periodKey: string; e: unknown }>>`
      SELECT s.periodKey AS periodKey, SUM(s.calculatedEarnings) AS e
      FROM ViewSnapshot s JOIN ClipSubmission c ON c.id = s.submissionId
      WHERE s.settlementStatus = 'UNSETTLED' AND c.clipperId = ${clipperId}
      GROUP BY s.periodKey`,
    prisma.$queryRaw<Array<{ campaignId: string; subs: unknown; v: unknown; e: unknown }>>`
      SELECT c.campaignId AS campaignId, COUNT(DISTINCT s.submissionId) AS subs,
             SUM(s.deltaViews) AS v, SUM(s.calculatedEarnings) AS e
      FROM ViewSnapshot s JOIN ClipSubmission c ON c.id = s.submissionId
      WHERE s.settlementStatus = 'UNSETTLED' AND c.clipperId = ${clipperId}
      GROUP BY c.campaignId`,
  ]);

  const titles = await campaignTitles(campaignRows.map((r) => r.campaignId));
  let cents = 0;
  let views = 0;
  const byCampaign: AccruedCampaign[] = campaignRows
    .map((r) => {
      const c = toCents(r.e);
      const v = Number(r.v ?? 0);
      cents += c;
      views += v;
      return {
        campaignId: r.campaignId,
        title: titles.get(r.campaignId) ?? "Kampanye",
        submissions: Number(r.subs ?? 0),
        views: v,
        amount: fromCents(c),
      };
    })
    .sort((a, b) => b.amount - a.amount);

  return {
    total: fromCents(cents),
    views,
    byPeriod: periodRows
      .map((r) => ({ periodKey: r.periodKey, amount: fromCents(toCents(r.e)) }))
      .sort((a, b) => a.periodKey.localeCompare(b.periodKey)),
    byCampaign,
  };
}

/** Total pendapatan semua clipper yang menunggu tutup buku (untuk ringkasan admin). */
export async function getAccruedTotal(): Promise<{ amount: number; clippers: number }> {
  const rows = await prisma.$queryRaw<{ e: unknown; n: unknown }[]>`
    SELECT SUM(s.calculatedEarnings) AS e, COUNT(DISTINCT c.clipperId) AS n
    FROM ViewSnapshot s JOIN ClipSubmission c ON c.id = s.submissionId
    WHERE s.settlementStatus = 'UNSETTLED'`;
  return { amount: fromCents(toCents(rows[0]?.e)), clippers: Number(rows[0]?.n ?? 0) };
}

/** Hitung clipper yang punya saldo tersedia >= minWithdrawAmount dan rekening siap transfer (rollover / PER_VIDEO). */
async function listRolloverEligibleClippers(minWithdrawAmount: number): Promise<Array<{ userId: string; balance: number }>> {
  const rows = await prisma.$queryRaw<{ userId: string; bal: unknown }[]>`
    SELECT wl.userId AS userId, SUM(wl.amount) AS bal
    FROM WalletLedger wl
    JOIN ClipperBankAccount ba ON ba.userId = wl.userId
    LEFT JOIN PayoutRequest pr ON pr.userId = wl.userId AND pr.status = 'PENDING'
    WHERE pr.id IS NULL
    GROUP BY wl.userId
    HAVING SUM(wl.amount) >= ${minWithdrawAmount}`;
  return rows.map((r) => ({ userId: r.userId, balance: fromCents(toCents(r.bal)) }));
}

/** Jumlah periode yang sudah melewati tanggal cutoff tetapi belum ditutup (untuk badge navigasi admin). */
export async function countClosablePeriods(now = new Date()): Promise<number> {
  const cfg = await getPlatformConfig();
  const cutoffDay = cfg.row.cutoffDayOfMonth;
  const minWithdraw = Number(cfg.row.minWithdrawAmount);
  const current = periodKeyOf(now, cutoffDay);
  const prev = previousPeriodKey(current);

  const [unsettledKeys, closingPeriods, closedKeys, rolloverEligible] = await Promise.all([
    prisma.$queryRaw<{ periodKey: string }[]>`
      SELECT DISTINCT periodKey FROM ViewSnapshot WHERE settlementStatus = 'UNSETTLED'`,
    prisma.settlementPeriod.findMany({ where: { status: "CLOSING" }, select: { periodKey: true } }),
    prisma.settlementPeriod.findMany({ where: { status: "CLOSED" }, select: { periodKey: true } }),
    listRolloverEligibleClippers(minWithdraw),
  ]);

  const closedSet = new Set(closedKeys.map((p) => p.periodKey));
  const candidates = new Set<string>();
  for (const r of unsettledKeys) if (isClosablePeriod(r.periodKey, now, cutoffDay)) candidates.add(r.periodKey);
  for (const p of closingPeriods) if (isClosablePeriod(p.periodKey, now, cutoffDay)) candidates.add(p.periodKey);
  if (rolloverEligible.length > 0 && isClosablePeriod(prev, now, cutoffDay)) candidates.add(prev);

  let count = 0;
  for (const key of candidates) if (!closedSet.has(key)) count += 1;
  return count;
}

export type PeriodRow = {
  periodKey: string;
  label: string;
  status: SettlementPeriodStatus;
  closable: boolean;
  isCurrent: boolean;
  cutoffAt: Date;
  payoutScheduledFor: Date;
  unsettledAmount: number;
  unsettledClippers: number;
  settledAmount: number;
  settledClippers: number;
  payoutCount: number;
  payoutAmount: number;
  closedAt: Date | null;
};

function asPeriodStatus(value: string | undefined): SettlementPeriodStatus {
  return value === "CLOSED" || value === "CLOSING" ? value : "OPEN";
}

/** Semua periode yang punya pendapatan bulanan / rekap / auto-payout, terbaru di atas. */
export async function listPeriods(now = new Date()): Promise<PeriodRow[]> {
  const cfg = await getPlatformConfig();
  const cutoffDay = cfg.row.cutoffDayOfMonth;
  const payoutDay = cfg.row.payoutDayOfMonth;
  const minWithdraw = Number(cfg.row.minWithdrawAmount);

  const [unsettled, settled, periods, payouts, rolloverEligible] = await Promise.all([
    prisma.$queryRaw<{ periodKey: string; e: unknown; n: unknown }[]>`
      SELECT s.periodKey AS periodKey, SUM(s.calculatedEarnings) AS e, COUNT(DISTINCT c.clipperId) AS n
      FROM ViewSnapshot s JOIN ClipSubmission c ON c.id = s.submissionId
      WHERE s.settlementStatus = 'UNSETTLED'
      GROUP BY s.periodKey`,
    prisma.monthlySettlement.groupBy({ by: ["periodKey"], _sum: { totalAmount: true }, _count: { _all: true } }),
    prisma.settlementPeriod.findMany(),
    prisma.payoutRequest.groupBy({
      by: ["periodKey"],
      where: { periodKey: { not: null }, status: { not: "REJECTED" } },
      _sum: { netTransferAmount: true },
      _count: { _all: true },
    }),
    listRolloverEligibleClippers(minWithdraw),
  ]);

  const current = periodKeyOf(now, cutoffDay);
  const prev = previousPeriodKey(current);
  const keys = new Set<string>([
    current,
    ...(rolloverEligible.length > 0 ? [prev] : []),
    ...unsettled.map((u) => u.periodKey),
    ...settled.map((s) => s.periodKey),
    ...periods.map((p) => p.periodKey),
    ...payouts.flatMap((p) => (p.periodKey ? [p.periodKey] : [])),
  ]);
  const uMap = new Map(unsettled.map((u) => [u.periodKey, u]));
  const sMap = new Map(settled.map((s) => [s.periodKey, s]));
  const pMap = new Map(periods.map((p) => [p.periodKey, p]));
  const payMap = new Map(payouts.filter((p) => p.periodKey).map((p) => [p.periodKey!, p]));

  return [...keys]
    .sort((a, b) => b.localeCompare(a))
    .map((key) => {
      const u = uMap.get(key);
      const s = sMap.get(key);
      const p = pMap.get(key);
      const pay = payMap.get(key);
      const status = asPeriodStatus(p?.status);
      const unsettledAmount = fromCents(toCents(u?.e));
      const hasRolloverForPrev = key === prev && rolloverEligible.length > 0;
      return {
        periodKey: key,
        label: periodLabel(key),
        status,
        closable:
          isClosablePeriod(key, now, cutoffDay) &&
          status !== "CLOSED" &&
          (unsettledAmount > 0 || status === "CLOSING" || hasRolloverForPrev),
        isCurrent: key === current,
        cutoffAt: p?.cutoffAt ?? cutoffTimestampOf(key, cutoffDay),
        payoutScheduledFor: p?.payoutScheduledFor ?? scheduledPayoutDate(key, payoutDay, cutoffDay),
        unsettledAmount,
        unsettledClippers: Number(u?.n ?? 0),
        settledAmount: Number(s?._sum.totalAmount ?? 0),
        settledClippers: s?._count._all ?? 0,
        payoutCount: pay?._count._all ?? 0,
        payoutAmount: Number(pay?._sum.netTransferAmount ?? 0),
        closedAt: p?.closedAt ?? null,
      };
    });
}

export type PayoutPrediction =
  | "AUTO_PAYOUT"
  | "ROLLOVER_MIN_AMOUNT"
  | "ROLLOVER_NO_BANK"
  | "HAS_PENDING_PAYOUT"
  | "PAYOUT_CREATED";

export type PreviewClipperRow = {
  clipperId: string;
  name: string;
  email: string;
  hasBankAccount: boolean;
  campaignCount: number;
  submissionCount: number;
  views: number;
  amount: number;
  walletBalance: number;
  projectedBalance: number;
  payoutPrediction: PayoutPrediction;
  payoutStatus: string | null;
  payoutAmount: number | null;
  campaigns: Array<{ campaignId: string; title: string; submissions: number; views: number; amount: number }>;
};

export type PayoutChangeView = {
  id: string;
  fromDate: Date;
  toDate: Date;
  reason: string;
  changedByName: string;
  createdAt: Date;
};

export type PeriodPreview = {
  periodKey: string;
  label: string;
  status: SettlementPeriodStatus;
  closable: boolean;
  cutoffAt: Date;
  payoutScheduledFor: Date;
  minWithdrawAmount: number;
  /** Views periode ini yang belum diperiksa admin. Tutup buku menunggu sampai antrean ini kosong. */
  pendingReadings: number;
  /** Views yang ditahan admin. Tidak menghalangi tutup buku; jika disetujui nanti, masuk ke periode berikutnya. */
  heldReadings: number;
  /** Riwayat perubahan target tanggal transfer periode ini, terbaru di atas. */
  payoutChanges: PayoutChangeView[];
  /** Clipper di halaman yang sedang dibuka. */
  rows: PreviewClipperRow[];
  /** Semua clipper pada periode ini, bukan hanya halaman ini. */
  clipperCount: number;
  page: number;
  pageCount: number;
  totalAmount: number;
  totalViews: number;
  autoPayoutCount: number;
  autoPayoutAmount: number;
  rolloverCount: number;
};

type ClipperSumRow = { clipperId: string; v: unknown; e: unknown };
type ClipperCampaignRow = { clipperId: string; campaignId: string; subs: unknown; v: unknown; e: unknown };
type ClipperTotal = { views: number; cents: number; unsettledCents: number };

async function countMonthlyReadings(key: string, status: "PENDING" | "HELD", cutoffDay: number | null): Promise<number> {
  const { start, end } = periodRange(key, cutoffDay);
  return prisma.viewReading.count({
    where: {
      status,
      updatedAt: { gte: start, lt: end },
      submission: { campaign: { settlementMode: "MONTHLY" } },
    },
  });
}

/** Rincian satu periode: simulasi sebelum tutup buku (termasuk prediksi auto-payout/rollover), atau rekap yang sudah ditutup. */
export async function previewPeriod(key: string, page = 1, now = new Date()): Promise<PeriodPreview> {
  if (!isPeriodKey(key)) throw new ServiceError("Periode tidak valid", 404);
  const cfg = await getPlatformConfig();
  const cutoffDay = cfg.row.cutoffDayOfMonth;
  const payoutDay = cfg.row.payoutDayOfMonth;
  const minWithdraw = Number(cfg.row.minWithdrawAmount);
  const current = periodKeyOf(now, cutoffDay);
  const prev = previousPeriodKey(current);

  const [period, unsettled, settled, periodPayouts, pendingReadings, heldReadings, rolloverEligible, payoutChangeRows] = await Promise.all([
    prisma.settlementPeriod.findUnique({ where: { periodKey: key } }),
    prisma.$queryRaw<ClipperSumRow[]>`
      SELECT c.clipperId AS clipperId, SUM(s.deltaViews) AS v, SUM(s.calculatedEarnings) AS e
      FROM ViewSnapshot s JOIN ClipSubmission c ON c.id = s.submissionId
      WHERE s.periodKey = ${key} AND s.settlementStatus = 'UNSETTLED'
      GROUP BY c.clipperId`,
    prisma.monthlySettlement.findMany({
      where: { periodKey: key },
      select: { clipperId: true, totalViews: true, totalAmount: true },
    }),
    prisma.payoutRequest.findMany({
      where: { periodKey: key, status: { not: "REJECTED" } },
      orderBy: { createdAt: "desc" },
      select: { userId: true, status: true, amountRequested: true, netTransferAmount: true },
    }),
    countMonthlyReadings(key, "PENDING", cutoffDay),
    countMonthlyReadings(key, "HELD", cutoffDay),
    listRolloverEligibleClippers(minWithdraw),
    prisma.settlementPayoutChange.findMany({
      where: { periodKey: key },
      orderBy: { createdAt: "desc" },
      take: 10,
      include: { changedBy: { select: { name: true } } },
    }),
  ]);

  const status = asPeriodStatus(period?.status);
  const totals = new Map<string, ClipperTotal>();
  function add(clipperId: string, views: number, cents: number, isUnsettled: boolean) {
    const cur = totals.get(clipperId) ?? { views: 0, cents: 0, unsettledCents: 0 };
    totals.set(clipperId, {
      views: cur.views + views,
      cents: cur.cents + cents,
      unsettledCents: cur.unsettledCents + (isUnsettled ? cents : 0),
    });
  }
  for (const r of unsettled) add(r.clipperId, Number(r.v ?? 0), toCents(r.e), true);
  for (const s of settled) add(s.clipperId, s.totalViews, toCents(s.totalAmount), false);
  for (const pay of periodPayouts) {
    if (!totals.has(pay.userId)) add(pay.userId, 0, 0, false);
  }
  if (status !== "CLOSED" && key === prev) {
    for (const r of rolloverEligible) {
      if (!totals.has(r.userId)) add(r.userId, 0, 0, false);
    }
  }

  const allIds = [...totals.keys()];
  const [balances, bankRows, pendingPayouts] =
    allIds.length > 0
      ? await Promise.all([
          prisma.walletLedger.groupBy({
            by: ["userId"],
            where: { userId: { in: allIds } },
            _sum: { amount: true },
          }),
          prisma.clipperBankAccount.findMany({
            where: { userId: { in: allIds } },
            select: { userId: true },
          }),
          prisma.payoutRequest.findMany({
            where: { userId: { in: allIds }, status: "PENDING" },
            select: { userId: true },
          }),
        ])
      : [[], [], []];

  const heldMap = await getHeldAmounts(allIds);
  const balanceMap = new Map(
    balances.map((b) => [b.userId, fromCents(toCents(b._sum.amount) - toCents(heldMap.get(b.userId)))]),
  );
  const bankSet = new Set(bankRows.map((b) => b.userId));
  const pendingPayoutSet = new Set(pendingPayouts.map((p) => p.userId));
  const periodPayoutMap = new Map(periodPayouts.map((p) => [p.userId, p]));

  const predictionMap = new Map<string, { prediction: PayoutPrediction; walletBalance: number; projectedBalance: number }>();
  let autoPayoutCount = 0;
  let autoPayoutCents = 0;
  let rolloverCount = 0;

  for (const id of allIds) {
    const t = totals.get(id)!;
    const walletBalance = balanceMap.get(id) ?? 0;
    const projectedBalance = status === "CLOSED" ? walletBalance : fromCents(toCents(walletBalance) + t.unsettledCents);
    const existingPay = periodPayoutMap.get(id);

    let prediction: PayoutPrediction;
    if (existingPay) {
      prediction = "PAYOUT_CREATED";
      autoPayoutCount += 1;
      autoPayoutCents += toCents(existingPay.netTransferAmount);
    } else if (status === "CLOSED") {
      // Periode sudah ditutup dan clipper ini tidak masuk antrean transfer saat tutup buku -> statusnya rollover.
      prediction = !bankSet.has(id) ? "ROLLOVER_NO_BANK" : "ROLLOVER_MIN_AMOUNT";
      rolloverCount += 1;
    } else if (pendingPayoutSet.has(id)) {
      prediction = "HAS_PENDING_PAYOUT";
    } else if (!bankSet.has(id)) {
      prediction = "ROLLOVER_NO_BANK";
      rolloverCount += 1;
    } else if (projectedBalance < minWithdraw) {
      prediction = "ROLLOVER_MIN_AMOUNT";
      rolloverCount += 1;
    } else {
      prediction = "AUTO_PAYOUT";
      autoPayoutCount += 1;
      autoPayoutCents += toCents(computeNetTransfer(projectedBalance, Number(cfg.row.adminTransferFee)));
    }
    predictionMap.set(id, { prediction, walletBalance, projectedBalance });
  }

  const ordered = [...totals.entries()].sort((a, b) => {
    const pa = predictionMap.get(a[0])?.projectedBalance ?? 0;
    const pb = predictionMap.get(b[0])?.projectedBalance ?? 0;
    return b[1].cents - a[1].cents || pb - pa || a[0].localeCompare(b[0]);
  });
  const pg = paginate(page, ordered.length);
  const pageIds = ordered.slice(pg.skip, pg.skip + pg.take).map(([id]) => id);

  const rows = pageIds.length
    ? await previewClipperRows(key, pageIds, totals, predictionMap, periodPayoutMap)
    : [];
  const totalCents = [...totals.values()].reduce((a, r) => a + r.cents, 0);
  const hasRolloverForPrev = key === prev && rolloverEligible.length > 0;

  return {
    periodKey: key,
    label: periodLabel(key),
    status,
    closable:
      isClosablePeriod(key, now, cutoffDay) &&
      status !== "CLOSED" &&
      (unsettled.length > 0 || status === "CLOSING" || hasRolloverForPrev),
    cutoffAt: period?.cutoffAt ?? cutoffTimestampOf(key, cutoffDay),
    payoutScheduledFor: period?.payoutScheduledFor ?? scheduledPayoutDate(key, payoutDay, cutoffDay),
    minWithdrawAmount: minWithdraw,
    pendingReadings,
    heldReadings,
    payoutChanges: payoutChangeRows.map((c) => ({
      id: c.id,
      fromDate: c.fromDate,
      toDate: c.toDate,
      reason: c.reason,
      changedByName: c.changedBy.name,
      createdAt: c.createdAt,
    })),
    rows,
    clipperCount: ordered.length,
    page: pg.page,
    pageCount: pg.pageCount,
    totalAmount: fromCents(totalCents),
    totalViews: [...totals.values()].reduce((a, r) => a + r.views, 0),
    autoPayoutCount,
    autoPayoutAmount: fromCents(autoPayoutCents),
    rolloverCount,
  };
}

/** Rincian kampanye hanya untuk clipper di halaman ini, urutan mengikuti `pageIds`. */
async function previewClipperRows(
  key: string,
  pageIds: string[],
  totals: Map<string, ClipperTotal>,
  predictionMap: Map<string, { prediction: PayoutPrediction; walletBalance: number; projectedBalance: number }>,
  periodPayoutMap: Map<string, { userId: string; status: string; amountRequested: Prisma.Decimal; netTransferAmount: Prisma.Decimal }>,
): Promise<PreviewClipperRow[]> {
  const [users, unsettled, settled] = await Promise.all([
    prisma.user.findMany({
      where: { id: { in: pageIds } },
      select: { id: true, name: true, email: true, bankAccount: { select: { id: true } } },
    }),
    prisma.$queryRaw<ClipperCampaignRow[]>`
      SELECT c.clipperId AS clipperId, c.campaignId AS campaignId, COUNT(DISTINCT s.submissionId) AS subs,
             SUM(s.deltaViews) AS v, SUM(s.calculatedEarnings) AS e
      FROM ViewSnapshot s JOIN ClipSubmission c ON c.id = s.submissionId
      WHERE s.periodKey = ${key} AND s.settlementStatus = 'UNSETTLED' AND c.clipperId IN (${Prisma.join(pageIds)})
      GROUP BY c.clipperId, c.campaignId`,
    prisma.monthlySettlement.findMany({
      where: { periodKey: key, clipperId: { in: pageIds } },
      include: { items: true },
    }),
  ]);

  const flat: Array<{ clipperId: string; campaignId: string; submissions: number; views: number; cents: number }> = [
    ...unsettled.map((r) => ({
      clipperId: r.clipperId,
      campaignId: r.campaignId,
      submissions: Number(r.subs ?? 0),
      views: Number(r.v ?? 0),
      cents: toCents(r.e),
    })),
    ...settled.flatMap((s) =>
      s.items.map((i) => ({
        clipperId: s.clipperId,
        campaignId: i.campaignId,
        submissions: i.submissionCount,
        views: i.views,
        cents: toCents(i.amount),
      })),
    ),
  ];

  const titles = await campaignTitles([...new Set(flat.map((f) => f.campaignId))]);
  const userMap = new Map(users.map((u) => [u.id, u]));
  const byClipper = new Map<string, PreviewClipperRow>();

  for (const id of pageIds) {
    const u = userMap.get(id);
    const total = totals.get(id);
    const pred = predictionMap.get(id);
    const pay = periodPayoutMap.get(id);
    byClipper.set(id, {
      clipperId: id,
      name: u?.name ?? "Clipper",
      email: u?.email ?? "",
      hasBankAccount: Boolean(u?.bankAccount),
      campaignCount: 0,
      submissionCount: 0,
      views: total?.views ?? 0,
      amount: fromCents(total?.cents ?? 0),
      walletBalance: pred?.walletBalance ?? 0,
      projectedBalance: pred?.projectedBalance ?? 0,
      payoutPrediction: pred?.prediction ?? "ROLLOVER_MIN_AMOUNT",
      payoutStatus: pay?.status ?? null,
      payoutAmount: pay ? Number(pay.netTransferAmount) : null,
      campaigns: [],
    });
  }

  for (const f of flat) {
    const row = byClipper.get(f.clipperId);
    if (!row) continue;
    const existing = row.campaigns.find((c) => c.campaignId === f.campaignId);
    if (existing) {
      existing.submissions += f.submissions;
      existing.views += f.views;
      existing.amount = fromCents(toCents(existing.amount) + f.cents);
    } else {
      row.campaigns.push({
        campaignId: f.campaignId,
        title: titles.get(f.campaignId) ?? "Kampanye",
        submissions: f.submissions,
        views: f.views,
        amount: fromCents(f.cents),
      });
    }
    row.submissionCount += f.submissions;
  }

  for (const row of byClipper.values()) {
    row.campaignCount = row.campaigns.length;
    row.campaigns.sort((a, b) => b.amount - a.amount);
  }
  return pageIds.map((id) => byClipper.get(id)!);
}

type SnapshotRow = { id: string; submissionId: string; campaignId: string; deltaViews: unknown; calculatedEarnings: unknown };

/** Fase 1: Pindahkan pendapatan UNSETTLED satu clipper untuk satu periode ke saldo. Null jika tidak ada yang perlu dipindah. */
async function settleClipper(key: string, clipperId: string) {
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM User WHERE id = ${clipperId} FOR UPDATE`;
    const snaps = await tx.$queryRaw<SnapshotRow[]>`
      SELECT s.id AS id, s.submissionId AS submissionId, c.campaignId AS campaignId,
             s.deltaViews AS deltaViews, s.calculatedEarnings AS calculatedEarnings
      FROM ViewSnapshot s JOIN ClipSubmission c ON c.id = s.submissionId
      WHERE s.periodKey = ${key} AND s.settlementStatus = 'UNSETTLED' AND c.clipperId = ${clipperId}
      FOR UPDATE`;
    if (snaps.length === 0) return null;

    const existing = await tx.monthlySettlement.findUnique({ where: { periodKey_clipperId: { periodKey: key, clipperId } } });
    if (existing) throw new Error("Rekap periode ini untuk clipper tersebut sudah ada");

    const byCampaign = new Map<string, { subs: Set<string>; views: number; cents: number }>();
    for (const s of snaps) {
      const cur = byCampaign.get(s.campaignId) ?? { subs: new Set<string>(), views: 0, cents: 0 };
      cur.subs.add(s.submissionId);
      cur.views += Number(s.deltaViews ?? 0);
      cur.cents += toCents(s.calculatedEarnings);
      byCampaign.set(s.campaignId, cur);
    }
    const totalCents = [...byCampaign.values()].reduce((a, c) => a + c.cents, 0);
    const totalViews = [...byCampaign.values()].reduce((a, c) => a + c.views, 0);
    const submissionCount = new Set(snaps.map((s) => s.submissionId)).size;
    const amount = fromCents(totalCents);

    const settlement = await tx.monthlySettlement.create({
      data: {
        periodKey: key,
        clipperId,
        campaignCount: byCampaign.size,
        submissionCount,
        totalViews,
        totalAmount: amount,
        items: {
          create: [...byCampaign.entries()].map(([campaignId, c]) => ({
            campaignId,
            submissionCount: c.subs.size,
            views: c.views,
            amount: fromCents(c.cents),
          })),
        },
      },
    });

    let ledgerId: string | null = null;
    if (amount > 0) {
      const ledger = await tx.walletLedger.create({
        data: {
          userId: clipperId,
          type: "MONTHLY_CREDIT",
          amount,
          referenceId: settlement.id,
          description: `Pendapatan ${periodLabel(key)} · ${byCampaign.size} kampanye, ${submissionCount} video`,
        },
      });
      ledgerId = ledger.id;
      await tx.monthlySettlement.update({ where: { id: settlement.id }, data: { ledgerId } });
    }

    await tx.viewSnapshot.updateMany({
      where: { id: { in: snaps.map((s) => s.id) } },
      data: { settlementStatus: "SETTLED", settlementId: settlement.id },
    });

    return { amount, campaignCount: byCampaign.size };
  });
}

type AutoPayoutOutcome =
  | { kind: "CREATED"; amount: number; net: number }
  | { kind: "ALREADY_CREATED" }
  | { kind: "HAS_PENDING" }
  | { kind: "ROLLOVER_NO_BANK" }
  | { kind: "ROLLOVER_MIN_AMOUNT" };

/**
 * Fase 2: Buat satu PayoutRequest kolektif otomatis jika saldo tersedia >= minWithdrawAmount dan rekening sudah terisi.
 * Aman diulang (idempoten): jika payout untuk (periodKey, clipperId) sudah pernah dibuat atau masih ada PENDING, dilewati.
 */
async function autoCreatePayoutForClipper(
  key: string,
  clipperId: string,
  minWithdraw: number,
  adminFee: number,
): Promise<AutoPayoutOutcome> {
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM User WHERE id = ${clipperId} FOR UPDATE`;

    const existingForPeriod = await tx.payoutRequest.findFirst({
      where: { userId: clipperId, periodKey: key, status: { not: "REJECTED" } },
      select: { id: true },
    });
    if (existingForPeriod) return { kind: "ALREADY_CREATED" };

    const pendingCount = await tx.payoutRequest.count({ where: { userId: clipperId, status: "PENDING" } });
    if (pendingCount > 0) return { kind: "HAS_PENDING" };

    const balance = await getBalance(clipperId, tx);
    if (balance < minWithdraw) return { kind: "ROLLOVER_MIN_AMOUNT" };

    const bank = await tx.clipperBankAccount.findUnique({ where: { userId: clipperId } });
    if (!bank) return { kind: "ROLLOVER_NO_BANK" };

    const net = computeNetTransfer(balance, adminFee);
    if (net <= 0) return { kind: "ROLLOVER_MIN_AMOUNT" };

    const settlement = await tx.monthlySettlement.findUnique({
      where: { periodKey_clipperId: { periodKey: key, clipperId } },
      select: { id: true, payout: { select: { id: true } } },
    });
    const settlementId = settlement && !settlement.payout ? settlement.id : null;

    const snapshot: BankSnapshot = {
      bankName: bank.bankName,
      accountNumber: bank.accountNumber,
      accountHolderName: bank.accountHolderName,
    };

    await tx.payoutRequest.create({
      data: {
        userId: clipperId,
        periodKey: key,
        settlementId,
        source: "AUTO_CUTOFF",
        amountRequested: balance,
        adminFee,
        netTransferAmount: net,
        bankSnapshot: JSON.stringify(snapshot),
        status: "PENDING",
      },
    });

    // Dana ditahan (bukan dipotong dari ledger). WITHDRAW_DEBIT baru dicatat saat admin menyelesaikan transfer (reviewPayout).
    return { kind: "CREATED", amount: balance, net };
  });
}

export type CloseSummary = {
  periodKey: string;
  settledClippers: number;
  totalAmount: number;
  payoutsCreated: number;
  payoutTotalAmount: number;
  rolloverMinAmount: number;
  rolloverNoBank: number;
  failed: Array<{ clipperId: string; message: string }>;
  closed: boolean;
};

/**
 * Jadwal tutup buku berikutnya yang masih terbuka.
 * Jika periode kalender saat ini sudah ditutup lebih awal, lompat ke periode sesudahnya.
 */
export async function nextOpenSchedule(now = new Date()): Promise<{ periodKey: string; cutoffAt: Date; payoutAt: Date }> {
  const cfg = await getPlatformConfig();
  const cutoffDay = cfg.row.cutoffDayOfMonth;
  const payoutDay = cfg.row.payoutDayOfMonth;
  let key = periodKeyOf(now, cutoffDay);

  for (let i = 0; i < 6; i++) {
    const row = await prisma.settlementPeriod.findUnique({
      where: { periodKey: key },
      select: { status: true, payoutScheduledFor: true },
    });
    if (!row || row.status === "OPEN") {
      return {
        periodKey: key,
        cutoffAt: cutoffTimestampOf(key, cutoffDay),
        payoutAt: row?.payoutScheduledFor ?? scheduledPayoutDate(key, payoutDay, cutoffDay),
      };
    }
    key = shiftPeriodKey(key, 1);
  }

  return {
    periodKey: key,
    cutoffAt: cutoffTimestampOf(key, cutoffDay),
    payoutAt: scheduledPayoutDate(key, payoutDay, cutoffDay),
  };
}

/** Tutup buku satu periode + buat antrean auto-payout kolektif. Aman dipanggil ulang (idempoten). */
export async function closePeriod(
  key: string,
  adminId: string,
  now = new Date(),
  options?: { early?: boolean },
): Promise<CloseSummary> {
  if (!isPeriodKey(key)) throw new ServiceError("Periode tidak valid", 400);
  if (activeClosures.has(key)) throw new ServiceError(`Tutup buku ${periodLabel(key)} sedang berjalan. Coba lagi sebentar lagi.`, 409);

  activeClosures.add(key);
  try {
    const cfg = await getPlatformConfig();
    const cutoffDay = cfg.row.cutoffDayOfMonth;
    const payoutDay = cfg.row.payoutDayOfMonth;
    const minWithdraw = Number(cfg.row.minWithdrawAmount);
    const adminFee = Number(cfg.row.adminTransferFee);

    const currentKey = periodKeyOf(now, cutoffDay);
    const existing = await prisma.settlementPeriod.findUnique({ where: { periodKey: key } });
    if (existing?.status === "CLOSED") throw new ServiceError(`Buku ${periodLabel(key)} sudah ditutup`);

    const due = isClosablePeriod(key, now, cutoffDay);
    const allowEarly = options?.early === true && key === currentKey;
    if (!due && existing?.status !== "CLOSING" && !allowEarly) {
      throw new ServiceError(
        key === currentKey
          ? "Periode ini belum melewati batas tanggal tutup buku. Gunakan Tutup buku sekarang untuk menutup periode berjalan lebih awal."
          : "Periode ini belum melewati batas tanggal tutup buku",
      );
    }

    const scheduledCutoff = cutoffTimestampOf(key, cutoffDay);
    const cutoffAt =
      !due && existing?.status === "CLOSING" && existing.cutoffAt && existing.cutoffAt.getTime() <= now.getTime()
        ? existing.cutoffAt
        : !due
          ? now
          : scheduledCutoff;
    const defaultPayoutAt = scheduledPayoutDate(key, payoutDay, cutoffDay);

    // Jika admin sudah mengubah target transfer periode ini, pertahankan nilai itu (jangan timpa dengan jadwal default).
    const periodRow = await prisma.settlementPeriod.upsert({
      where: { periodKey: key },
      update: {},
      create: { periodKey: key, status: "OPEN", cutoffAt, payoutScheduledFor: defaultPayoutAt },
    });
    const payoutScheduledFor = periodRow.payoutScheduledFor ?? defaultPayoutAt;

    await prisma.$transaction(async (tx) => {
      const rows = await tx.$queryRaw<{ status: string }[]>`SELECT status FROM SettlementPeriod WHERE periodKey = ${key} FOR UPDATE`;
      if (rows[0]?.status === "CLOSED") throw new ServiceError(`Buku ${periodLabel(key)} sudah ditutup`);
      if (rows[0]?.status !== "CLOSING") {
        const pending = await countMonthlyReadings(key, "PENDING", cutoffDay);
        if (pending > 0) {
          throw new ServiceError(
            `Masih ada ${pending} video yang views-nya belum diperiksa untuk ${periodLabel(key)}. Periksa dulu di Verifikasi views.`,
          );
        }
      }
      // Setelah status CLOSING, views baru yang disetujui masuk ke periode terbuka berikutnya (services/viewUpdate.ts).
      await tx.settlementPeriod.update({
        where: { periodKey: key },
        data: { status: "CLOSING", cutoffAt, payoutScheduledFor },
      });
    });

    const summary: CloseSummary = {
      periodKey: key,
      settledClippers: 0,
      totalAmount: 0,
      payoutsCreated: 0,
      payoutTotalAmount: 0,
      rolloverMinAmount: 0,
      rolloverNoBank: 0,
      failed: [],
      closed: false,
    };
    const notices: Array<{ clipperId: string; amount: number; campaignCount: number }> = [];

    // Fase 1: Pindahkan semua snapshot UNSETTLED periode ini ke WalletLedger.
    const unsettledClippers = await prisma.$queryRaw<{ clipperId: string }[]>`
      SELECT DISTINCT c.clipperId AS clipperId
      FROM ViewSnapshot s JOIN ClipSubmission c ON c.id = s.submissionId
      WHERE s.periodKey = ${key} AND s.settlementStatus = 'UNSETTLED'`;

    let totalCents = 0;
    for (const { clipperId } of unsettledClippers) {
      try {
        const res = await settleClipper(key, clipperId);
        if (!res) continue;
        summary.settledClippers += 1;
        totalCents += toCents(res.amount);
        if (res.amount > 0) notices.push({ clipperId, ...res });
      } catch (err) {
        summary.failed.push({ clipperId, message: err instanceof Error ? err.message : "Gagal memproses tutup buku" });
      }
    }
    summary.totalAmount = fromCents(totalCents);

    // Fase 2: Auto-Payout kolektif untuk semua clipper dengan saldo positif (termasuk rollover & PER_VIDEO).
    const positiveBalanceClippers = await prisma.$queryRaw<{ userId: string }[]>`
      SELECT userId FROM WalletLedger
      GROUP BY userId
      HAVING SUM(amount) > 0`;

    let payoutCents = 0;
    for (const { userId } of positiveBalanceClippers) {
      try {
        const res = await autoCreatePayoutForClipper(key, userId, minWithdraw, adminFee);
        if (res.kind === "CREATED") {
          summary.payoutsCreated += 1;
          payoutCents += toCents(res.net);
        } else if (res.kind === "ROLLOVER_MIN_AMOUNT") {
          summary.rolloverMinAmount += 1;
        } else if (res.kind === "ROLLOVER_NO_BANK") {
          summary.rolloverNoBank += 1;
        }
      } catch (err) {
        summary.failed.push({ clipperId: userId, message: err instanceof Error ? err.message : "Gagal membuat antrean transfer" });
      }
    }
    summary.payoutTotalAmount = fromCents(payoutCents);

    if (summary.failed.length === 0) {
      await prisma.settlementPeriod.update({
        where: { periodKey: key },
        data: { status: "CLOSED", closedAt: now, closedById: adminId, cutoffAt, payoutScheduledFor },
      });
      summary.closed = true;
    }

    if (notices.length > 0) {
      const users = await prisma.user.findMany({
        where: { id: { in: notices.map((n) => n.clipperId) } },
        select: { id: true, name: true, email: true },
      });
      const userMap = new Map(users.map((u) => [u.id, u]));
      await Promise.all(
        notices.map((n) => {
          const u = userMap.get(n.clipperId);
          return u
            ? notifyMonthlySettlement({ user: { name: u.name, email: u.email }, periodKey: key, amount: n.amount, campaignCount: n.campaignCount })
            : undefined;
        }),
      );
    }

    return summary;
  } finally {
    activeClosures.delete(key);
  }
}

/**
 * Ubah target tanggal transfer untuk SATU periode (tidak mengubah aturan global).
 * Tanggal harus setelah batas tutup buku periode tersebut. Setiap perubahan dicatat di SettlementPayoutChange.
 * Catatan: antrean pencairan (PayoutRequest) tidak memuat tanggal, jadi perubahan ini hanya mengubah target yang tercatat.
 */
export async function updatePeriodPayoutDate(
  key: string,
  payoutDate: string,
  reason: string,
  adminId: string,
): Promise<{ periodKey: string; fromDate: Date; toDate: Date }> {
  if (!isPeriodKey(key)) throw new ServiceError("Periode tidak valid", 404);
  const toDate = payoutDateAt(payoutDate);
  if (!toDate) throw new ServiceError("Tanggal transfer tidak valid", 400);

  const cfg = await getPlatformConfig();
  const cutoffDay = cfg.row.cutoffDayOfMonth;
  const scheduledCutoff = cutoffTimestampOf(key, cutoffDay);
  const existing = await prisma.settlementPeriod.findUnique({ where: { periodKey: key } });
  const boundary =
    existing?.cutoffAt && existing.cutoffAt.getTime() < scheduledCutoff.getTime() ? existing.cutoffAt : scheduledCutoff;
  if (toDate.getTime() <= boundary.getTime()) {
    throw new ServiceError("Tanggal transfer harus setelah batas tutup buku periode ini", 400);
  }
  const defaultPayoutAt = scheduledPayoutDate(key, cfg.row.payoutDayOfMonth, cutoffDay);

  return prisma.$transaction(async (tx) => {
    const period = await tx.settlementPeriod.upsert({
      where: { periodKey: key },
      update: {},
      create: { periodKey: key, status: "OPEN", cutoffAt: scheduledCutoff, payoutScheduledFor: defaultPayoutAt },
    });
    const fromDate = period.payoutScheduledFor ?? defaultPayoutAt;
    if (fromDate.getTime() === toDate.getTime()) {
      throw new ServiceError("Tanggal transfer sama dengan jadwal saat ini", 400);
    }

    await tx.settlementPeriod.update({ where: { periodKey: key }, data: { payoutScheduledFor: toDate } });
    await tx.settlementPayoutChange.create({
      data: { periodKey: key, fromDate, toDate, reason, changedById: adminId },
    });
    return { periodKey: key, fromDate, toDate };
  });
}

export type ScheduledCutoffResult = {
  enabled: boolean;
  ranAt: string;
  processed: CloseSummary[];
  skipped: Array<{ periodKey: string; reason: string; pendingReadings?: number }>;
};

/**
 * Dipanggil oleh cron (/api/cron/monthly-cutoff). Menutup semua periode yang sudah melewati
 * tanggal cutoff custom dan tidak punya antrean verifikasi views PENDING.
 */
export async function runScheduledCutoff(now = new Date()): Promise<ScheduledCutoffResult> {
  const cfg = await getPlatformConfig();
  const result: ScheduledCutoffResult = {
    enabled: cfg.row.autoCutoffEnabled,
    ranAt: now.toISOString(),
    processed: [],
    skipped: [],
  };
  if (!cfg.row.autoCutoffEnabled) return result;

  const cutoffDay = cfg.row.cutoffDayOfMonth;
  const periods = await listPeriods(now);
  // Proses dari periode terlama ke terbaru agar saldo rollover terkumpul berurutan.
  const closable = periods.filter((p) => p.closable).sort((a, b) => a.periodKey.localeCompare(b.periodKey));

  for (const p of closable) {
    if (p.status !== "CLOSING") {
      const pending = await countMonthlyReadings(p.periodKey, "PENDING", cutoffDay);
      if (pending > 0) {
        result.skipped.push({ periodKey: p.periodKey, reason: "PENDING_READINGS", pendingReadings: pending });
        continue;
      }
    }
    try {
      const summary = await closePeriod(p.periodKey, "SYSTEM_CRON", now);
      result.processed.push(summary);
    } catch (err) {
      result.skipped.push({
        periodKey: p.periodKey,
        reason: err instanceof Error ? err.message : "FAILED",
      });
    }
  }

  return result;
}

export type ClipperSettlementView = {
  id: string;
  periodKey: string;
  label: string;
  campaignCount: number;
  submissionCount: number;
  totalViews: number;
  totalAmount: number;
  createdAt: Date;
  items: Array<{ campaignId: string; title: string; submissions: number; views: number; amount: number }>;
};

/** Rekap bulanan yang sudah masuk saldo seorang clipper, terbaru di atas. */
export async function listClipperSettlements(clipperId: string, take = 24): Promise<ClipperSettlementView[]> {
  const rows = await prisma.monthlySettlement.findMany({
    where: { clipperId },
    orderBy: { periodKey: "desc" },
    take,
    include: { items: { include: { campaign: { select: { title: true } } } } },
  });
  return rows.map((r) => ({
    id: r.id,
    periodKey: r.periodKey,
    label: periodLabel(r.periodKey),
    campaignCount: r.campaignCount,
    submissionCount: r.submissionCount,
    totalViews: r.totalViews,
    totalAmount: Number(r.totalAmount),
    createdAt: r.createdAt,
    items: r.items
      .map((i) => ({ campaignId: i.campaignId, title: i.campaign.title, submissions: i.submissionCount, views: i.views, amount: Number(i.amount) }))
      .sort((a, b) => b.amount - a.amount),
  }));
}
