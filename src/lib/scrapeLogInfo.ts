// Penjelasan dan rekomendasi untuk setiap hasil pengecekan views otomatis. Fungsi murni, aman dipakai di server dan client.

import type { BadgeColor } from "@/lib/constants";

export const LOG_CODES = [
  "NOT_FOUND",
  "RATE_LIMITED",
  "NOT_CONFIGURED",
  "TIMEOUT",
  "UPSTREAM_ERROR",
  "UNEXPECTED_ERROR",
  "QUEUED",
  "APPLIED",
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
    explanation: "Data views untuk link ini tidak ditemukan. Video bisa saja sudah dihapus, diprivat, dibatasi wilayah, atau linknya bukan video sungguhan.",
    steps: [
      "Buka link video dan pastikan masih bisa diputar.",
      "Jika video tidak bisa dibuka atau hanya data contoh, tolak setoran itu supaya tidak terus dicek dan tidak memakan jatah harian.",
      "Jika video normal, klik Cek views sekarang lagi nanti. Platform kadang menolak sementara.",
      "Jika perlu angkanya sekarang, buka halaman setoran lalu pakai Input views.",
    ],
  },
  RATE_LIMITED: {
    label: "Kredit pengecekan habis",
    color: "amber",
    explanation: "Penyedia data views menolak karena kredit habis. Pengecekan otomatis berhenti sampai kredit tersedia lagi.",
    steps: [
      "Cek sisa kredit di akun Apify (console.apify.com/billing), lalu tambah paket atau tunggu kredit bulanan diperbarui.",
      "Sambil menunggu, isi views lewat Input views supaya clipper tidak tertahan.",
    ],
  },
  NOT_CONFIGURED: {
    label: "Kunci belum benar",
    color: "amber",
    explanation: "Kunci pengecekan views belum diisi, atau ditolak oleh penyedia data.",
    steps: [
      "Buka Pengaturan, lalu isi atau ganti kolom Apify (sumber views).",
      "Pastikan yang ditempel adalah token dari console.apify.com/settings/integrations, bukan kata sandi.",
      "Klik Simpan, lalu klik Cek views sekarang.",
    ],
  },
  TIMEOUT: {
    label: "Pengecekan terlalu lama",
    color: "amber",
    explanation: "Penyedia data tidak membalas dalam batas waktu. Biasanya sementara.",
    steps: [
      "Klik Cek views sekarang lagi beberapa menit kemudian.",
      "Jika sering terjadi, cek status layanan di status.apify.com atau perpanjang jeda cek ulang di Pengaturan.",
    ],
  },
  UPSTREAM_ERROR: {
    label: "Penyedia data bermasalah",
    color: "red",
    explanation: "Penyedia data views membalas dengan galat atau format yang tidak dikenali.",
    steps: [
      "Coba lagi nanti. Gangguan di penyedia data biasanya cepat pulih.",
      "Jika berulang, buka akun Apify > Runs, lihat proses yang gagal, lalu cek pesannya.",
    ],
  },
  UNEXPECTED_ERROR: {
    label: "Kesalahan tak terduga",
    color: "red",
    explanation: "Terjadi kesalahan di dalam aplikasi saat memproses hasil pengecekan.",
    steps: [
      "Baca pesan lengkap di bawah dan teruskan ke tim teknis jika berulang.",
      "Isi views lewat Input views jika angkanya mendesak.",
    ],
  },
  QUEUED: {
    label: "Perlu ditinjau",
    color: "amber",
    explanation: "Views berhasil diambil, tetapi angkanya janggal (misalnya lonjakan atau pendapatan besar), jadi menunggu tinjauan admin. Saldo clipper belum berubah.",
    steps: ["Buka halaman Verifikasi views, cek angka dan tanda peringatannya, lalu setujui atau tolak."],
  },
  APPLIED: {
    label: "Langsung dicatat",
    color: "emerald",
    explanation: "Views berhasil diambil dan wajar, jadi langsung dicatat tanpa menunggu persetujuan.",
    steps: ["Tidak perlu tindakan."],
  },
  SUBMIT_CHECK: {
    label: "Cek saat disetor",
    color: "blue",
    explanation: "Video dicek otomatis begitu clipper menyetor. Views ini ditampilkan saat review dan akan dicatat bersamaan dengan persetujuan setoran.",
    steps: ["Buka Review setoran. Jika video valid, setujui. Views saat disetor langsung dihitung."],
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
