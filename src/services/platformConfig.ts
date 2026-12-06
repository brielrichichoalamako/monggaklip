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
import type { PlatformSettingsInput } from "@/lib/validations/settings";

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
  FACEBOOK: platformEntrySchema.optional(),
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
    TIKTOK: { enabled: true, provider: "APIFY" },
    INSTAGRAM: { enabled: true, provider: "APIFY" },
    YOUTUBE: { enabled: true, provider: "APIFY" },
    FACEBOOK: { enabled: true, provider: "APIFY" },
  });
}

/** Semua platform memakai Apify. Baris lama (RapidAPI, YouTube Data API) diselaraskan sekali. */
export function withApifyProviders(raw: string): { value: string; changed: boolean } {
  let json: Record<string, Record<string, unknown>>;
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("invalid");
    json = parsed as Record<string, Record<string, unknown>>;
  } catch {
    return { value: defaultSupportedPlatforms(), changed: true };
  }
  let changed = false;
  for (const key of PLATFORMS) {
    const current = json[key] && typeof json[key] === "object" ? json[key] : {};
    if (current.provider === "APIFY") continue;
    json[key] = { ...current, provider: "APIFY" };
    changed = true;
  }
  return { value: changed ? JSON.stringify(json) : raw, changed };
}

/**
 * Simpan pengaturan admin. Override per platform digabung ke JSON lama supaya
 * field `provider` yang tidak diedit dari UI tetap terjaga.
 */
export async function updatePlatformSettings(input: PlatformSettingsInput) {
  const current = await getPlatformConfig();
  let json: Record<string, Record<string, unknown>> = {};
  try {
    const parsed = JSON.parse(current.row.supportedPlatforms) as unknown;
    if (parsed && typeof parsed === "object") json = parsed as Record<string, Record<string, unknown>>;
  } catch {
    json = JSON.parse(defaultSupportedPlatforms()) as Record<string, Record<string, unknown>>;
  }

  for (const p of PLATFORMS) {
    const o = input.platformOverrides[p];
    if (!o) continue;
    const entry = { ...(json[p] ?? {}) };
    if (o.enabled !== undefined) entry.enabled = o.enabled;
    if (o.syncMode !== undefined) entry.syncMode = o.syncMode;
    else delete entry.syncMode;
    entry.provider = "APIFY";
    json[p] = entry;
  }

  return prisma.platformConfig.update({
    where: { id: "default" },
    data: {
      minWithdrawAmount: input.minWithdrawAmount,
      adminTransferFee: input.adminTransferFee,
      cutoffDayOfMonth: input.cutoffDayOfMonth ?? null,
      payoutDayOfMonth: input.payoutDayOfMonth,
      autoCutoffEnabled: input.autoCutoffEnabled,
      viewSyncMode: input.viewSyncMode,
      verificationMode: input.verificationMode,
      dailyScrapeQuota: input.dailyScrapeQuota,
      scrapeIntervalHours: input.scrapeIntervalHours,
      supportedPlatforms: JSON.stringify(json),
    },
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
  let row = await prisma.platformConfig.upsert({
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
      cutoffDayOfMonth: DEFAULTS.cutoffDayOfMonth,
      payoutDayOfMonth: DEFAULTS.payoutDayOfMonth,
      autoCutoffEnabled: DEFAULTS.autoCutoffEnabled,
    },
  });

  const aligned = withApifyProviders(row.supportedPlatforms);
  if (aligned.changed) {
    row = await prisma.platformConfig.update({
      where: { id: "default" },
      data: { supportedPlatforms: aligned.value },
    });
  }

  return {
    row,
    overrides: parseOverrides(row.supportedPlatforms),
    viewSyncMode: pickOne(VIEW_SYNC_MODES, row.viewSyncMode, DEFAULTS.viewSyncMode),
    verificationMode: pickOne(VERIFICATION_MODES, row.verificationMode, DEFAULTS.verificationMode),
  };
}
