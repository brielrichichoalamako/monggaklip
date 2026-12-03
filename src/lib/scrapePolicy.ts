// SSOT untuk keputusan "boleh panggil scraper atau tidak".
// Dipakai oleh cron, tombol "Sync Views Sekarang", dan UI admin. Jangan duplikasi.

import { APP_TIMEZONE, type Platform, type ViewSyncMode } from "@/lib/constants";

export type PolicyConfig = {
  viewSyncMode: ViewSyncMode;
  dailyScrapeQuota: number;
  scrapeIntervalHours: number;
  quotaUsedToday: number;
  quotaResetAt: Date | null;
};

/** Override per platform dari PlatformConfig.supportedPlatforms (JSON). */
export type PlatformOverrides = Partial<Record<Platform, { syncMode?: ViewSyncMode; enabled?: boolean }>>;

export type ScrapeDecision =
  | { allowed: true; reason: "OK" }
  | { allowed: false; reason: "MANUAL_MODE" | "PLATFORM_DISABLED" | "QUOTA_EXHAUSTED" | "INTERVAL_NOT_ELAPSED" | "NOT_APPROVED" | "CAMPAIGN_NOT_ACTIVE" | "CUTOFF_REACHED" };

/** Mode efektif = override platform jika ada, kalau tidak pakai mode global. */
export function effectiveSyncMode(
  platform: Platform,
  global: ViewSyncMode,
  overrides: PlatformOverrides,
): ViewSyncMode {
  return overrides[platform]?.syncMode ?? global;
}

/** Tanggal (YYYY-MM-DD) di zona waktu aplikasi, untuk reset kuota harian. */
export function localDateKey(date: Date, timeZone: string = APP_TIMEZONE): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

/** Kuota harian dianggap reset jika tanggal lokal sudah berganti sejak quotaResetAt. */
export function getEffectiveQuotaUsed(config: PolicyConfig, now: Date = new Date()): number {
  if (!config.quotaResetAt) return 0;
  return localDateKey(config.quotaResetAt) === localDateKey(now) ? config.quotaUsedToday : 0;
}

export function getRemainingQuota(config: PolicyConfig, now: Date = new Date()): number {
  return Math.max(0, config.dailyScrapeQuota - getEffectiveQuotaUsed(config, now));
}

export function decideScrape(params: {
  platform: Platform;
  config: PolicyConfig;
  overrides: PlatformOverrides;
  submission: { status: string; lastScrapedAt: Date | null };
  campaignStatus: string;
  cutoffReached: boolean;
  /** true jika dipicu admin (tombol manual). Tetap memotong kuota, tetapi melewati interval. */
  triggeredByAdmin: boolean;
  /**
   * Cek awal saat clipper menyetor video: setoran masih PENDING_REVIEW dan belum pernah di-scrape.
   * Kebijakan lainnya (mode, platform aktif, kuota) tetap berlaku; hanya syarat "sudah disetujui" dan interval yang dilewati.
   */
  initialCheck?: boolean;
  now?: Date;
}): ScrapeDecision {
  const { platform, config, overrides, submission, campaignStatus, cutoffReached, triggeredByAdmin, initialCheck } = params;
  const now = params.now ?? new Date();

  const expectedStatus = initialCheck ? "PENDING_REVIEW" : "APPROVED";
  if (submission.status !== expectedStatus) return { allowed: false, reason: "NOT_APPROVED" };
  if (campaignStatus !== "ACTIVE") return { allowed: false, reason: "CAMPAIGN_NOT_ACTIVE" };
  if (cutoffReached) return { allowed: false, reason: "CUTOFF_REACHED" };

  if (overrides[platform]?.enabled === false) return { allowed: false, reason: "PLATFORM_DISABLED" };

  const mode = effectiveSyncMode(platform, config.viewSyncMode, overrides);
  if (mode === "MANUAL") return { allowed: false, reason: "MANUAL_MODE" };

  // dailyScrapeQuota hanya bersifat informasi/acuan harian; jika melebihi target, pengecekan tetap berjalan.

  if (!initialCheck && !triggeredByAdmin && mode === "HYBRID" && submission.lastScrapedAt) {
    const elapsedMs = now.getTime() - submission.lastScrapedAt.getTime();
    if (elapsedMs < config.scrapeIntervalHours * 60 * 60 * 1000) {
      return { allowed: false, reason: "INTERVAL_NOT_ELAPSED" };
    }
  }

  return { allowed: true, reason: "OK" };
}

/** Pilih siapa yang diproses lebih dulu: belum pernah di-scrape, lalu yang paling lama. */
export function prioritySortKey(lastScrapedAt: Date | null): number {
  return lastScrapedAt ? lastScrapedAt.getTime() : Number.NEGATIVE_INFINITY;
}
