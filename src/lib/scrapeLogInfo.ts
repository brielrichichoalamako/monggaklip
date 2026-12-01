// Penjelasan dan rekomendasi untuk setiap hasil log scraper. Fungsi murni, aman dipakai di server dan client.

import type { BadgeColor } from "@/lib/constants";

export const LOG_CODES = [
  "NOT_FOUND",
  "RATE_LIMITED",
  "NOT_CONFIGURED",
  "TIMEOUT",
  "UPSTREAM_ERROR",
  "UNEXPECTED_ERROR",
  "QUEUED",
  "UNCHANGED",
  "SUBMIT_CHECK",
] as const;
export type LogCode = (typeof LOG_CODES)[number];

/** Kode untuk filter: hanya kegagalan. Kode sukses ("QUEUED", "UNCHANGED") ikut filter Berhasil. */
export const FAILURE_CODES = ["NOT_FOUND", "RATE_LIMITED", "NOT_CONFIGURED", "TIMEOUT", "UPSTREAM_ERROR", "UNEXPECTED_ERROR"] as const;

type Info = {
  label: string;
  color: BadgeColor;
  explanation: string;
  steps: string[];
};

export const LOG_CODE_INFO: Record<LogCode, Info> = {
  NOT_FOUND: {
    label: "Video tidak ditemukan",
    color: "red",
    explanation: "Scraper tidak menemukan data views untuk link ini. Video bisa saja sudah dihapus, diprivat, dibatasi wilayah, atau linknya bukan video sungguhan.",
    steps: [
      "Buka link video dan pastikan masih bisa diputar.",
      "Jika video tidak bisa dibuka atau hanya data contoh, tolak setoran itu supaya berhenti ikut di sync dan tidak memakan kuota.",
      "Jika video normal, jalankan sync lagi nanti. Platform kadang menolak sementara.",
      "Jika perlu angkanya sekarang, buka halaman setoran lalu pakai Input views.",
    ],
  },
  RATE_LIMITED: {
    label: "Kuota atau saldo habis",
    color: "amber",
    explanation: "Penyedia data menolak karena kuota atau kredit habis. Sync otomatis berhenti sampai kuota pulih.",
    steps: [
      "TikTok dan Instagram: cek sisa kredit di console.apify.com/billing, lalu tambah paket atau tunggu kredit bulanan diperbarui.",
      "YouTube: cek kuota YouTube Data API di Google Cloud Console.",
      "Sambil menunggu, isi views lewat Input views supaya clipper tidak tertahan.",
    ],
  },
  NOT_CONFIGURED: {
    label: "Kredensial belum benar",
    color: "amber",
    explanation: "Token atau kunci API belum diisi, atau ditolak oleh penyedia data.",
    steps: [
      "Buka Pengaturan, lalu isi atau ganti kolom Apify (TikTok dan Instagram) atau YouTube Data API.",
      "Pastikan yang ditempel adalah API token dari console.apify.com/settings/integrations, bukan kata sandi.",
      "Klik Simpan kredensial, lalu jalankan Sync views sekarang.",
    ],
  },
  TIMEOUT: {
    label: "Scraper terlalu lama",
    color: "amber",
    explanation: "Scraper tidak membalas dalam batas waktu. Biasanya sementara.",
    steps: [
      "Jalankan sync lagi beberapa menit kemudian.",
      "Jika sering terjadi, cek status Apify di status.apify.com atau kurangi frekuensi sync.",
    ],
  },
  UPSTREAM_ERROR: {
    label: "Penyedia data bermasalah",
    color: "red",
    explanation: "Penyedia data (Apify atau Google) membalas dengan error atau format yang tidak dikenali.",
    steps: [
      "Coba lagi nanti. Gangguan di penyedia data biasanya cepat pulih.",
      "Jika berulang, buka Apify Console > Runs, lihat run yang gagal, lalu cek pesannya.",
    ],
  },
  UNEXPECTED_ERROR: {
    label: "Kesalahan tak terduga",
    color: "red",
    explanation: "Terjadi kesalahan di dalam aplikasi saat memproses hasil scraper.",
    steps: [
      "Baca pesan lengkap di bawah, lalu cek log server untuk jejaknya.",
      "Isi views lewat Input views jika angkanya mendesak.",
    ],
  },
  QUEUED: {
    label: "Menunggu persetujuan",
    color: "blue",
    explanation: "Views berhasil diambil dan menunggu persetujuan admin. Saldo clipper belum berubah.",
    steps: ["Buka halaman Verifikasi views, cek angka di antrean Menunggu persetujuan, lalu setujui atau tolak."],
  },
  SUBMIT_CHECK: {
    label: "Cek saat disetor",
    color: "blue",
    explanation: "Video dicek otomatis begitu clipper menyetor. Views ini hanya informasi untuk review dan belum dibayar.",
    steps: ["Buka Review setoran. Jika video valid, setujui. Views mulai dihitung dan dibayar di sinkronisasi berikutnya."],
  },
  UNCHANGED: {
    label: "Tidak ada perubahan",
    color: "slate",
    explanation: "Views tidak berubah dari catatan terakhir, atau turun sehingga diabaikan. Tidak ada yang perlu dilakukan.",
    steps: ["Tidak perlu tindakan."],
  },
};

export type ParsedLog = {
  code: LogCode | null;
  /** Pesan tanpa awalan kode. */
  detail: string;
};

/** Ambil kode dari pesan log ("NOT_FOUND: ..."). Log berhasil tanpa catatan tidak punya kode. */
export function parseLogMessage(message: string | null | undefined): ParsedLog {
  if (!message) return { code: null, detail: "" };
  const match = message.match(/^([A-Z_]+)(?::\s*(.*))?$/s);
  const code = match?.[1] as LogCode | undefined;
  if (code && (LOG_CODES as readonly string[]).includes(code)) {
    return { code, detail: (match?.[2] ?? "").trim() };
  }
  return { code: null, detail: message };
}
