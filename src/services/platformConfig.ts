import "server-only";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import {
  DEFAULTS,
  PLATFORMS,
  SCRAPE_PROVIDERS,
  VIEW_SYNC_MODES,
  VERIFICATION_MODES,
  type ViewSyncMode,
  type VerificationMode,
} from "@/lib/constants";
import type { PlatformOverrides } from "@/lib/scrapePolicy";

/** Bentuk JSON di PlatformConfig.supportedPlatforms. Tidak ada API key di sini. */
const platformEntrySchema = z.object({
  enabled: z.boolean().optional(),
  provider: z.enum(SCRAPE_PROVIDERS).optional(),
  syncMode: z.enum(VIEW_SYNC_MODES).optional(),
});

const supportedPlatformsSchema = z.object({
  TIKTOK: platformEntrySchema.optional(),
  INSTAGRAM: platformEntrySchema.optional(),
  YOUTUBE: platformEntrySchema.optional(),
});

/** Pilih nilai dari daftar union; jika tidak valid, pakai fallback. */
function pickOne<T extends string>(values: readonly T[], value: string, fallback: T): T {
  return (values as readonly string[]).includes(value) ? (value as T) : fallback;
}

export function parseOverrides(raw: string): PlatformOverrides {
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return {};
  }
  const parsed = supportedPlatformsSchema.safeParse(json);
  if (!parsed.success) return {};

  const out: PlatformOverrides = {};
  for (const p of PLATFORMS) {
    const entry = parsed.data[p];
    if (entry) out[p] = { enabled: entry.enabled, syncMode: entry.syncMode };
  }
  return out;
}

export function defaultSupportedPlatforms(): string {
  return JSON.stringify({
    TIKTOK: { enabled: true, provider: "RAPIDAPI" },
    INSTAGRAM: { enabled: true, provider: "RAPIDAPI" },
    YOUTUBE: { enabled: true, provider: "YOUTUBE_DATA_API" },
  });
}

export type PlatformConfigView = {
  row: Awaited<ReturnType<typeof prisma.platformConfig.findUniqueOrThrow>>;
  overrides: PlatformOverrides;
  viewSyncMode: ViewSyncMode;
  verificationMode: VerificationMode;
};

/**
 * Singleton PlatformConfig (id = "default"). Dibuat otomatis dengan default jika belum ada,
 * sehingga cron tidak pernah gagal karena baris konfigurasi belum di-seed.
 */
export async function getPlatformConfig(): Promise<PlatformConfigView> {
  const row = await prisma.platformConfig.upsert({
    where: { id: "default" },
    update: {},
    create: {
      id: "default",
      minWithdrawAmount: DEFAULTS.minWithdrawAmount,
      adminTransferFee: DEFAULTS.adminTransferFee,
      supportedPlatforms: defaultSupportedPlatforms(),
      viewSyncMode: DEFAULTS.viewSyncMode,
      verificationMode: DEFAULTS.verificationMode,
      dailyScrapeQuota: DEFAULTS.dailyScrapeQuota,
      scrapeIntervalHours: DEFAULTS.scrapeIntervalHours,
    },
  });

  return {
    row,
    overrides: parseOverrides(row.supportedPlatforms),
    viewSyncMode: pickOne(VIEW_SYNC_MODES, row.viewSyncMode, DEFAULTS.viewSyncMode),
    verificationMode: pickOne(VERIFICATION_MODES, row.verificationMode, DEFAULTS.verificationMode),
  };
}
