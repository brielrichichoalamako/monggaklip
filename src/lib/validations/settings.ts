import { z } from "zod";
import { VERIFICATION_MODES, VIEW_SYNC_MODES } from "@/lib/constants";

const platformOverrideSchema = z.object({
  syncMode: z.enum(VIEW_SYNC_MODES).optional(),
  enabled: z.boolean().optional(),
});

export const platformSettingsSchema = z.object({
  minWithdrawAmount: z.coerce.number().min(0).max(1_000_000_000),
  adminTransferFee: z.coerce.number().min(0).max(1_000_000_000),
  viewSyncMode: z.enum(VIEW_SYNC_MODES),
  verificationMode: z.enum(VERIFICATION_MODES),
  dailyScrapeQuota: z.coerce.number().int().min(0).max(10_000),
  scrapeIntervalHours: z.coerce.number().int().min(1).max(168),
  platformOverrides: z
    .object({
      TIKTOK: platformOverrideSchema.optional(),
      INSTAGRAM: platformOverrideSchema.optional(),
      YOUTUBE: platformOverrideSchema.optional(),
    })
    .partial(),
});
export type PlatformSettingsInput = z.infer<typeof platformSettingsSchema>;
