import { z } from "zod";
import { VERIFICATION_MODES, VIEW_SYNC_MODES } from "@/lib/constants";
import { optionalNumber } from "@/lib/validations/helpers";

const platformOverrideSchema = z.object({
  syncMode: z.enum(VIEW_SYNC_MODES).optional(),
  enabled: z.boolean().optional(),
});

export const platformSettingsSchema = z.object({
  minWithdrawAmount: z.coerce.number().min(0).max(1_000_000_000),
  adminTransferFee: z.coerce.number().min(0).max(1_000_000_000),
  cutoffDayOfMonth: optionalNumber(
    z.coerce
      .number({ invalid_type_error: "Tanggal tutup buku harus angka 1-28" })
      .int("Tanggal tutup buku harus bilangan bulat")
      .min(1, "Tanggal tutup buku minimal 1")
      .max(28, "Tanggal tutup buku maksimal 28"),
  ),
  payoutDayOfMonth: z.coerce
    .number({ invalid_type_error: "Tanggal transfer harus angka 1-28" })
    .int("Tanggal transfer harus bilangan bulat")
    .min(1, "Tanggal transfer minimal 1")
    .max(28, "Tanggal transfer maksimal 28"),
  autoCutoffEnabled: z.boolean(),
  viewSyncMode: z.enum(VIEW_SYNC_MODES),
  verificationMode: z.enum(VERIFICATION_MODES),
  dailyScrapeQuota: z.coerce.number().int().min(0).max(10_000),
  scrapeIntervalHours: z.coerce.number().int().min(1).max(168),
  platformOverrides: z
    .object({
      TIKTOK: platformOverrideSchema.optional(),
      INSTAGRAM: platformOverrideSchema.optional(),
      YOUTUBE: platformOverrideSchema.optional(),
      FACEBOOK: platformOverrideSchema.optional(),
    })
    .partial(),
});
export type PlatformSettingsInput = z.infer<typeof platformSettingsSchema>;

const optionalSecret = z.string().trim().max(500).optional();

/** Kosong = jangan ubah nilai yang sudah tersimpan. */
export const integrationSecretsSchema = z.object({
  APIFY_TOKEN: optionalSecret,
  BREVO_API_KEY: optionalSecret,
  BREVO_SENDER_EMAIL: z.union([z.string().trim().email("Email pengirim tidak valid"), z.literal("")]).optional(),
  BREVO_SENDER_NAME: optionalSecret,
  CRON_SECRET: z.union([z.string().trim().min(16, "Cron secret minimal 16 karakter").max(200), z.literal("")]).optional(),
});
export type IntegrationSecretsInput = z.infer<typeof integrationSecretsSchema>;
