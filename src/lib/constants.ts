// SSOT: semua union, label, badge, dan konstanta bisnis ada di sini.
// Database menyimpan String; nilai yang valid didefinisikan di file ini.

export const ROLES = ["ADMIN", "CLIPPER"] as const;
export type Role = (typeof ROLES)[number];

export const PLATFORMS = ["TIKTOK", "INSTAGRAM", "YOUTUBE", "FACEBOOK"] as const;
export type Platform = (typeof PLATFORMS)[number];

export const SOCIAL_ACCOUNT_STATUSES = ["PENDING", "VERIFIED", "REJECTED"] as const;
export type SocialAccountStatus = (typeof SOCIAL_ACCOUNT_STATUSES)[number];

export const CAMPAIGN_STATUSES = ["DRAFT", "ACTIVE", "PAUSED_BUDGET", "PAUSED_MANUAL", "COMPLETED"] as const;
export type CampaignStatus = (typeof CAMPAIGN_STATUSES)[number];

export const CUTOFF_MODES = ["BUDGET_EXHAUSTED", "TIME_LIMIT"] as const;
export type CutoffMode = (typeof CUTOFF_MODES)[number];

export const SUBMISSION_STATUSES = ["PENDING_REVIEW", "APPROVED", "REJECTED", "CUTOFF_REACHED"] as const;
export type SubmissionStatus = (typeof SUBMISSION_STATUSES)[number];

export const PAYOUT_STATUSES = ["PENDING", "APPROVED_PAID", "REJECTED"] as const;
export type PayoutStatus = (typeof PAYOUT_STATUSES)[number];

export const LEDGER_TYPES = ["EARNING_CREDIT", "MONTHLY_CREDIT", "WITHDRAW_DEBIT", "WITHDRAW_REFUND"] as const;
export type LedgerType = (typeof LEDGER_TYPES)[number];

/** Jenis ledger yang dihitung sebagai pendapatan clipper. Semua penjumlahan pendapatan memakai daftar ini. */
export const EARNING_LEDGER_TYPES = ["EARNING_CREDIT", "MONTHLY_CREDIT"] as const satisfies readonly LedgerType[];

// ---------- Cara pembayaran kampanye ----------

/** Semua kampanye dibayar saat tutup buku: pendapatan dikumpulkan lalu masuk saldo pada tanggal cutoff. Mode PER_VIDEO sudah dinonaktifkan. */
export const SETTLEMENT_MODES = ["MONTHLY"] as const;
export type SettlementMode = (typeof SETTLEMENT_MODES)[number];

export const SETTLEMENT_MODE_LABELS: Record<SettlementMode, string> = {
  MONTHLY: "Dibayar saat tutup buku",
};

export const SETTLEMENT_MODE_HINTS: Record<SettlementMode, string> = {
  MONTHLY: "Pendapatan dikumpulkan sampai tanggal tutup buku, lalu masuk saldo dan ikut antrean transfer pada jadwal tutup buku.",
};

export const PAYOUT_SOURCES = ["AUTO_CUTOFF", "MANUAL_LEGACY"] as const;
export type PayoutSource = (typeof PAYOUT_SOURCES)[number];

/** INSTANT: sudah masuk saldo atau tidak ada uang. UNSETTLED: menunggu tutup buku. SETTLED: sudah masuk saldo lewat tutup buku. VOIDED: hangus sebelum tutup buku. */
export const SNAPSHOT_SETTLEMENT_STATUSES = ["INSTANT", "UNSETTLED", "SETTLED", "VOIDED"] as const;
export type SnapshotSettlementStatus = (typeof SNAPSHOT_SETTLEMENT_STATUSES)[number];

/** Snapshot yang uangnya sudah masuk saldo clipper (langsung atau lewat tutup buku yang selesai). */
export const SETTLED_SNAPSHOT_STATUSES = ["SETTLED", "INSTANT"] as const satisfies readonly SnapshotSettlementStatus[];
/** Snapshot yang uangnya masih menunggu tutup buku. */
export const UNSETTLED_SNAPSHOT_STATUS = "UNSETTLED" as const satisfies SnapshotSettlementStatus;
/** Semua snapshot yang dihitung sebagai uang (VOIDED tidak dihitung). */
export const MONEY_SNAPSHOT_STATUSES = [UNSETTLED_SNAPSHOT_STATUS, ...SETTLED_SNAPSHOT_STATUSES] as const;

export const SETTLEMENT_PERIOD_STATUSES = ["OPEN", "CLOSING", "CLOSED"] as const;
export type SettlementPeriodStatus = (typeof SETTLEMENT_PERIOD_STATUSES)[number];

export const SETTLEMENT_PERIOD_STATUS_LABELS: Record<SettlementPeriodStatus, string> = {
  OPEN: "Belum ditutup",
  CLOSING: "Sedang diproses",
  CLOSED: "Sudah ditutup",
};

/** Setoran yang views-nya dihitung dan dibayar. */
export const PAID_SUBMISSION_STATUSES = ["APPROVED", "CUTOFF_REACHED"] as const;

/** Pembacaan views yang belum diputuskan admin: dihitung sebagai perkiraan. */
export const ESTIMATE_READING_STATUSES = ["PENDING", "HELD"] as const;

// ---------- Analitik ----------

export const PERFORMANCE_RANGES = ["30d", "90d", "12m"] as const;
export type PerformanceRange = (typeof PERFORMANCE_RANGES)[number];

export const PERFORMANCE_RANGE_LABELS: Record<PerformanceRange, string> = {
  "30d": "30 hari",
  "90d": "90 hari",
  "12m": "12 bulan",
};

export const SNAPSHOT_SOURCES = ["AUTO_SCRAPER", "ADMIN_MANUAL"] as const;
export type SnapshotSource = (typeof SNAPSHOT_SOURCES)[number];

export const VIEW_SYNC_MODES = ["AUTO", "HYBRID", "MANUAL"] as const;
export type ViewSyncMode = (typeof VIEW_SYNC_MODES)[number];

export const VERIFICATION_MODES = ["AUTO", "ADMIN_ONLY"] as const;
export type VerificationMode = (typeof VERIFICATION_MODES)[number];

/** Satu sumber data: Apify. Nilai lama tetap ada agar data yang tersimpan masih terbaca lalu diselaraskan ke APIFY. */
export const SCRAPE_PROVIDERS = ["APIFY", "YOUTUBE_DATA_API", "RAPIDAPI"] as const;
export type ScrapeProvider = (typeof SCRAPE_PROVIDERS)[number];

/** Actor Apify untuk views. Semua platform memakai satu token APIFY_TOKEN. */
export const TIKTOK_APIFY_ACTOR = "clockworks/tiktok-scraper";
export const INSTAGRAM_APIFY_ACTOR = "apify/instagram-scraper";
export const YOUTUBE_APIFY_ACTOR = "streamers/youtube-scraper";
export const FACEBOOK_APIFY_ACTOR = "laptime/facebook-reels-scraper";

export const SCRAPER_SOURCE_LABELS: Record<Platform, string> = {
  TIKTOK: `Apify · ${TIKTOK_APIFY_ACTOR}`,
  INSTAGRAM: `Apify · ${INSTAGRAM_APIFY_ACTOR}`,
  YOUTUBE: `Apify · ${YOUTUBE_APIFY_ACTOR}`,
  FACEBOOK: `Apify · ${FACEBOOK_APIFY_ACTOR}`,
};

// ---------- Persetujuan views hasil scraper ----------

/** HELD = ditahan admin: tidak bisa disetujui dan tidak di-scrape ulang sampai dilanjutkan. */
export const VIEW_READING_STATUSES = ["PENDING", "HELD", "APPROVED", "REJECTED", "EXPIRED"] as const;
export type ViewReadingStatus = (typeof VIEW_READING_STATUSES)[number];

export const READING_RECOMMENDATIONS = ["APPROVE", "CHECK"] as const;
export type ReadingRecommendation = (typeof READING_RECOMMENDATIONS)[number];

export const READING_FLAGS = ["FIRST_READING_LARGE", "BIG_JUMP", "HIGH_PAYOUT", "BUDGET_NEAR_LIMIT", "CAPPED"] as const;
export type ReadingFlag = (typeof READING_FLAGS)[number];

/** `warn` = admin sebaiknya cek video dulu. `info` = hanya keterangan. */
export const READING_FLAG_INFO: Record<ReadingFlag, { label: string; hint: string; level: "warn" | "info" }> = {
  FIRST_READING_LARGE: {
    label: "Pembacaan pertama besar",
    hint: "Ini pembacaan pertama dan seluruh views lama ikut dibayar. Pastikan video diunggah untuk kampanye ini, bukan video lama yang sudah ramai.",
    level: "warn",
  },
  BIG_JUMP: {
    label: "Lonjakan views",
    hint: "Views naik tajam dibanding catatan sebelumnya. Buka video dan cek angkanya wajar, bukan hasil iklan atau views palsu.",
    level: "warn",
  },
  HIGH_PAYOUT: {
    label: "Pendapatan besar",
    hint: "Nilai yang akan masuk ke saldo clipper cukup besar. Cek angka views dan tarif per 1.000 views sebelum menyetujui.",
    level: "warn",
  },
  BUDGET_NEAR_LIMIT: {
    label: "Budget hampir habis",
    hint: "Jika disetujui, pemakaian budget kampanye mencapai batas jeda otomatis dan kampanye akan dijeda.",
    level: "warn",
  },
  CAPPED: {
    label: "Dipotong batas",
    hint: "Pendapatan dipotong oleh batas maksimal per video atau sisa budget kampanye. Sisa views tetap tercatat belum dibayar.",
    level: "info",
  },
};

export const READING_RECOMMENDATION_LABELS: Record<ReadingRecommendation, string> = {
  APPROVE: "Aman disetujui",
  CHECK: "Periksa dulu",
};

export const READING_REVIEW_THRESHOLDS = {
  /** Pendapatan satu pembacaan yang mulai ditandai "Pendapatan besar" (Rupiah). */
  highPayout: 1_000_000,
  /** Views yang dibayar pada pembayaran pertama yang ditandai "Pembacaan pertama besar". */
  firstReadingViews: 50_000,
  /** Views naik minimal sekian kali lipat dari catatan sebelumnya... */
  jumpRatio: 3,
  /** ...dan selisihnya minimal sekian views, supaya video kecil tidak ikut ditandai. */
  jumpMinDelta: 10_000,
} as const;

/**
 * Pengecekan views berkala yang wajar (tanpa tanda "Periksa dulu") langsung dicatat tanpa antre.
 * Hanya yang janggal masuk ke "Verifikasi views". Setoran yang disetujui admin otomatis ikut
 * mencatat views saat disetor, jadi admin tidak memverifikasi hal yang sama dua kali.
 */
export const AUTO_APPLY_SAFE_READINGS = true;

/** Alasan admin perlu mengisi views manual (bila tidak ada alasan, views terisi otomatis). */
export const MANUAL_VIEWS_REASONS = ["MANUAL_MODE", "PLATFORM_DISABLED", "NOT_CONFIGURED", "QUOTA_EXHAUSTED", "LAST_FAILED"] as const;
export type ManualViewsReason = (typeof MANUAL_VIEWS_REASONS)[number];

export const MANUAL_VIEWS_REASON_LABELS: Record<ManualViewsReason, string> = {
  MANUAL_MODE: "Mode manual",
  PLATFORM_DISABLED: "Pengecekan platform nonaktif",
  NOT_CONFIGURED: "Kunci belum diisi",
  QUOTA_EXHAUSTED: "Jatah hari ini habis",
  LAST_FAILED: "Pengecekan terakhir gagal",
};

/** Batas tunggu cek views saat clipper menyetor, supaya halaman tidak menggantung bila scraper lambat. */
export const SUBMIT_CHECK_WAIT_MS = 20_000;

// ---------- Bank dan e-wallet tujuan pencairan ----------

/** Daftar saran. Tujuan lain tetap bisa ditulis sendiri lewat pilihan "Lainnya". */
export const BANK_GROUPS = {
  "Bank besar": ["BCA", "BRI", "BNI", "Mandiri", "BSI (Bank Syariah Indonesia)", "BTN", "CIMB Niaga", "Permata", "Danamon", "OCBC", "Maybank Indonesia", "Panin", "BTPN", "Bank Mega", "Bank Syariah Muamalat"],
  "Bank digital": ["Jago", "SeaBank", "Allo Bank", "blu by BCA Digital", "Jenius (BTPN)", "NeoBank (Bank Neo Commerce)", "Bank Raya", "Bank Hana", "Krom Bank", "Superbank", "Bank Aladin Syariah", "Motion Banking"],
  "Bank daerah": ["Bank DKI", "BJB", "Bank Jatim", "Bank Jateng", "BPD DIY", "BPD Bali", "Bank Sumut", "Bank Nagari", "Bank Riau Kepri", "Bank Sumsel Babel", "Bank Lampung", "Bank Kalbar", "Bank Kalsel", "Bank Kaltimtara", "Bank Sulselbar", "Bank Sulutgo", "Bank NTB Syariah", "Bank NTT", "Bank Papua", "Bank Aceh Syariah", "Bank Jambi", "Bank Bengkulu", "Bank Maluku Malut", "Bank Sultra", "Bank Kalteng"],
  "Bank lain": ["Bank Sinarmas", "Bank Mayapada", "UOB Indonesia", "HSBC Indonesia", "DBS Indonesia", "Citibank", "Standard Chartered", "Commonwealth Bank", "Bank Woori Saudara", "KB Bank (Bukopin)", "Bank Mestika", "Bank Ganesha", "Bank Victoria", "Bank Capital", "QNB Indonesia", "Bank Nobu", "Bank Amar", "Bank Artha Graha", "Bank China Construction", "Bank Mandiri Taspen", "BCA Syariah", "BNI Syariah", "BRI Syariah", "Permata Syariah", "CIMB Niaga Syariah", "Panin Syariah", "BJB Syariah"],
  "E-wallet": ["DANA", "GoPay", "OVO", "ShopeePay", "LinkAja", "iSaku", "Sakuku", "DOKU", "Paytren"],
} as const;

export const BANK_NAMES: readonly string[] = Object.values(BANK_GROUPS).flat();

/** Nilai pilihan "Lainnya" di form (tidak disimpan ke database). */
export const BANK_OTHER_VALUE = "__lainnya__";

// ---------- Label Bahasa Indonesia ----------

export const ROLE_LABELS: Record<Role, string> = {
  ADMIN: "Admin",
  CLIPPER: "Clipper",
};

export const PLATFORM_LABELS: Record<Platform, string> = {
  TIKTOK: "TikTok",
  INSTAGRAM: "Instagram Reels",
  YOUTUBE: "YouTube Shorts",
  FACEBOOK: "Facebook Reels",
};

export const CAMPAIGN_STATUS_LABELS: Record<CampaignStatus, string> = {
  DRAFT: "Draft",
  ACTIVE: "Aktif",
  PAUSED_BUDGET: "Dijeda (budget habis)",
  PAUSED_MANUAL: "Dijeda (manual)",
  COMPLETED: "Selesai",
};

export const SUBMISSION_STATUS_LABELS: Record<SubmissionStatus, string> = {
  PENDING_REVIEW: "Menunggu review",
  APPROVED: "Disetujui",
  REJECTED: "Ditolak",
  CUTOFF_REACHED: "Masa hitung selesai",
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
  MONTHLY_CREDIT: "Pendapatan bulanan",
  WITHDRAW_DEBIT: "Penarikan dana",
  WITHDRAW_REFUND: "Pengembalian penarikan",
};

export const CUTOFF_MODE_LABELS: Record<CutoffMode, string> = {
  BUDGET_EXHAUSTED: "Sampai budget habis",
  TIME_LIMIT: "Batas waktu (hari)",
};

export const VIEW_SYNC_MODE_LABELS: Record<ViewSyncMode, string> = {
  AUTO: "Otomatis penuh",
  HYBRID: "Terjadwal (jatah harian)",
  MANUAL: "Manual saja",
};

export const VERIFICATION_MODE_LABELS: Record<VerificationMode, string> = {
  AUTO: "Otomatis (cek bio)",
  ADMIN_ONLY: "Admin verifikasi manual",
};

/** Istilah yang tampil di layar. Pakai ini agar bahasa di semua halaman sama dan bebas istilah teknis. */
export const TERMS = {
  rate: "Tarif per 1.000 views",
  rateShort: "Tarif",
  perThousand: "/1.000 views",
  earnCap: "Batas pendapatan per video",
  viewCap: "Batas views dibayar per video",
  minViews: "Minimum views agar dibayar",
  autoCheck: "Pengecekan views otomatis",
  autoCheckLog: "Riwayat pengecekan views",
  autoCheckQuota: "Jatah pengecekan hari ini",
  viewsChecked: "Views terverifikasi",
  earned: "Pendapatan masuk",
  earnedToWallet: "Pendapatan masuk saldo",
  estimate: "Perkiraan (menunggu verifikasi)",
  accrued: "Menunggu tutup buku",
  balanceAvailable: "Saldo belum dicairkan",
  paidOut: "Sudah dicairkan",
  pendingTransfer: "Menunggu transfer",
  settlementMode: "Cara pembayaran",
  monthlyClose: "Tutup buku bulanan",
  bankUnreadable: "Data rekening tidak terbaca",
} as const;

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
  DRAFT: "slate",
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

export const SETTLEMENT_MODE_COLORS: Record<SettlementMode, BadgeColor> = {
  MONTHLY: "violet",
};

export const SETTLEMENT_PERIOD_STATUS_COLORS: Record<SettlementPeriodStatus, BadgeColor> = {
  OPEN: "amber",
  CLOSING: "blue",
  CLOSED: "emerald",
};

export const PLATFORM_COLORS: Record<Platform, BadgeColor> = {
  TIKTOK: "slate",
  INSTAGRAM: "violet",
  YOUTUBE: "red",
  FACEBOOK: "blue",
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
  cutoffDayOfMonth: 20 as number | null,
  payoutDayOfMonth: 25,
  autoCutoffEnabled: true,
} as const;

/** Mapping prefix kode verifikasi bio. Contoh: MK-4921. */
export const VERIFICATION_CODE_PREFIX = "MK";

export const APP_NAME = process.env.NEXT_PUBLIC_APP_NAME ?? "Mongga Klip";
