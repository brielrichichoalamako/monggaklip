// SSOT: semua union, label, badge, dan konstanta bisnis ada di sini.
// Database menyimpan String; nilai yang valid didefinisikan di file ini.

export const ROLES = ["ADMIN", "CLIPPER"] as const;
export type Role = (typeof ROLES)[number];

export const PLATFORMS = ["TIKTOK", "INSTAGRAM", "YOUTUBE"] as const;
export type Platform = (typeof PLATFORMS)[number];

export const SOCIAL_ACCOUNT_STATUSES = ["PENDING", "VERIFIED", "REJECTED"] as const;
export type SocialAccountStatus = (typeof SOCIAL_ACCOUNT_STATUSES)[number];

export const CAMPAIGN_STATUSES = ["ACTIVE", "PAUSED_BUDGET", "PAUSED_MANUAL", "COMPLETED"] as const;
export type CampaignStatus = (typeof CAMPAIGN_STATUSES)[number];

export const CUTOFF_MODES = ["BUDGET_EXHAUSTED", "TIME_LIMIT"] as const;
export type CutoffMode = (typeof CUTOFF_MODES)[number];

export const SUBMISSION_STATUSES = ["PENDING_REVIEW", "APPROVED", "REJECTED", "CUTOFF_REACHED"] as const;
export type SubmissionStatus = (typeof SUBMISSION_STATUSES)[number];

export const PAYOUT_STATUSES = ["PENDING", "APPROVED_PAID", "REJECTED"] as const;
export type PayoutStatus = (typeof PAYOUT_STATUSES)[number];

export const LEDGER_TYPES = ["EARNING_CREDIT", "WITHDRAW_DEBIT", "WITHDRAW_REFUND"] as const;
export type LedgerType = (typeof LEDGER_TYPES)[number];

export const SNAPSHOT_SOURCES = ["AUTO_SCRAPER", "ADMIN_MANUAL"] as const;
export type SnapshotSource = (typeof SNAPSHOT_SOURCES)[number];

export const VIEW_SYNC_MODES = ["AUTO", "HYBRID", "MANUAL"] as const;
export type ViewSyncMode = (typeof VIEW_SYNC_MODES)[number];

export const VERIFICATION_MODES = ["AUTO", "ADMIN_ONLY"] as const;
export type VerificationMode = (typeof VERIFICATION_MODES)[number];

export const SCRAPE_PROVIDERS = ["YOUTUBE_DATA_API", "RAPIDAPI", "APIFY"] as const;
export type ScrapeProvider = (typeof SCRAPE_PROVIDERS)[number];

export const BANK_NAMES = ["BCA", "BRI", "BNI", "Mandiri", "CIMB Niaga", "Permata", "DANA", "GoPay", "OVO", "ShopeePay"] as const;

// ---------- Label Bahasa Indonesia ----------

export const ROLE_LABELS: Record<Role, string> = {
  ADMIN: "Admin",
  CLIPPER: "Clipper",
};

export const PLATFORM_LABELS: Record<Platform, string> = {
  TIKTOK: "TikTok",
  INSTAGRAM: "Instagram Reels",
  YOUTUBE: "YouTube Shorts",
};

export const CAMPAIGN_STATUS_LABELS: Record<CampaignStatus, string> = {
  ACTIVE: "Aktif",
  PAUSED_BUDGET: "Dijeda (budget habis)",
  PAUSED_MANUAL: "Dijeda (manual)",
  COMPLETED: "Selesai",
};

export const SUBMISSION_STATUS_LABELS: Record<SubmissionStatus, string> = {
  PENDING_REVIEW: "Menunggu review",
  APPROVED: "Disetujui",
  REJECTED: "Ditolak",
  CUTOFF_REACHED: "Batas tercapai",
};

export const PAYOUT_STATUS_LABELS: Record<PayoutStatus, string> = {
  PENDING: "Menunggu transfer",
  APPROVED_PAID: "Sudah dicairkan",
  REJECTED: "Ditolak",
};

export const SOCIAL_ACCOUNT_STATUS_LABELS: Record<SocialAccountStatus, string> = {
  PENDING: "Menunggu verifikasi",
  VERIFIED: "Terverifikasi",
  REJECTED: "Ditolak",
};

export const LEDGER_TYPE_LABELS: Record<LedgerType, string> = {
  EARNING_CREDIT: "Pendapatan views",
  WITHDRAW_DEBIT: "Penarikan dana",
  WITHDRAW_REFUND: "Pengembalian penarikan",
};

export const CUTOFF_MODE_LABELS: Record<CutoffMode, string> = {
  BUDGET_EXHAUSTED: "Sampai budget habis",
  TIME_LIMIT: "Batas waktu (hari)",
};

export const VIEW_SYNC_MODE_LABELS: Record<ViewSyncMode, string> = {
  AUTO: "Otomatis penuh",
  HYBRID: "Hybrid (kuota harian)",
  MANUAL: "Manual saja",
};

export const VERIFICATION_MODE_LABELS: Record<VerificationMode, string> = {
  AUTO: "Otomatis (cek bio)",
  ADMIN_ONLY: "Admin verifikasi manual",
};

// ---------- Warna badge (Tremor color token) ----------

export type BadgeColor = "slate" | "blue" | "emerald" | "amber" | "red" | "violet";

export const SUBMISSION_STATUS_COLORS: Record<SubmissionStatus, BadgeColor> = {
  PENDING_REVIEW: "amber",
  APPROVED: "emerald",
  REJECTED: "red",
  CUTOFF_REACHED: "slate",
};

export const PAYOUT_STATUS_COLORS: Record<PayoutStatus, BadgeColor> = {
  PENDING: "amber",
  APPROVED_PAID: "emerald",
  REJECTED: "red",
};

export const CAMPAIGN_STATUS_COLORS: Record<CampaignStatus, BadgeColor> = {
  ACTIVE: "emerald",
  PAUSED_BUDGET: "amber",
  PAUSED_MANUAL: "slate",
  COMPLETED: "blue",
};

export const SOCIAL_ACCOUNT_STATUS_COLORS: Record<SocialAccountStatus, BadgeColor> = {
  PENDING: "amber",
  VERIFIED: "emerald",
  REJECTED: "red",
};

export const PLATFORM_COLORS: Record<Platform, BadgeColor> = {
  TIKTOK: "slate",
  INSTAGRAM: "violet",
  YOUTUBE: "red",
};

// ---------- Konstanta bisnis ----------

/** Auto-pause kampanye saat budget terpakai mencapai rasio ini. */
export const BUDGET_AUTO_PAUSE_RATIO = 0.95;

/** Views per satuan CPM. CPM = Rupiah per 1.000 views. */
export const VIEWS_PER_CPM_UNIT = 1000;

/** Ukuran upload bukti transfer maksimal (byte). */
export const RECEIPT_MAX_BYTES = 2 * 1024 * 1024;

/** Tipe file bukti transfer yang diterima. */
export const RECEIPT_ALLOWED_MIME = ["image/jpeg", "image/png", "image/webp"] as const;

/** Sisi terpanjang setelah resize sebelum disimpan. */
export const RECEIPT_MAX_DIMENSION = 1600;

/** Masa berlaku token verifikasi email dan reset password (ms). */
export const EMAIL_VERIFICATION_TTL_MS = 24 * 60 * 60 * 1000;
export const PASSWORD_RESET_TTL_MS = 60 * 60 * 1000;

/** Interval refresh status user di JWT (ms), supaya user nonaktif tertendang. */
export const SESSION_USER_REFRESH_MS = 5 * 60 * 1000;

/** Batas submission yang diproses per satu eksekusi cron (agar < 120 detik). */
export const SYNC_BATCH_SIZE = 25;

/** Zona waktu untuk reset kuota harian scraper. */
export const APP_TIMEZONE = process.env.APP_TIMEZONE ?? "Asia/Jakarta";

export const DEFAULTS = {
  minWithdrawAmount: 50_000,
  adminTransferFee: 0,
  viewSyncMode: "HYBRID" as ViewSyncMode,
  verificationMode: "ADMIN_ONLY" as VerificationMode,
  dailyScrapeQuota: 150,
  scrapeIntervalHours: 12,
} as const;

/** Mapping prefix kode verifikasi bio. Contoh: MK-4921. */
export const VERIFICATION_CODE_PREFIX = "MK";

export const APP_NAME = process.env.NEXT_PUBLIC_APP_NAME ?? "Mongga Klip";
