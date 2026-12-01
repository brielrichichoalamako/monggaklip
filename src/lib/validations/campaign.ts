import { z } from "zod";
import { CAMPAIGN_STATUSES, CUTOFF_MODES, PLATFORMS } from "@/lib/constants";
import { optionalNumber } from "@/lib/validations/helpers";

const moneyField = (label: string) =>
  z.coerce
    .number({ invalid_type_error: `${label} harus angka` })
    .nonnegative(`${label} tidak boleh negatif`)
    .max(1_000_000_000_000, `${label} terlalu besar`);

export const platformRateSchema = z.object({
  platform: z.enum(PLATFORMS),
  cpmRate: moneyField("CPM"),
  isEnabled: z.boolean(),
});

export const campaignBaseSchema = z.object({
  title: z.string().trim().min(3, "Judul minimal 3 karakter").max(150),
  description: z.string().trim().min(10, "Deskripsi minimal 10 karakter").max(5000),
  youtubeSourceUrl: z
    .string()
    .trim()
    .url("URL sumber YouTube tidak valid")
    .refine((u) => /(youtube\.com|youtu\.be)/i.test(u), "Harus link YouTube"),
  materialsUrl: z.preprocess(
    (v) => (typeof v === "string" && v.trim() === "" ? null : v),
    z
      .string()
      .trim()
      .url("Link folder bahan tidak valid")
      .max(1000)
      .refine((u) => /^https:\/\//i.test(u), "Link bahan harus https")
      .nullable()
      .optional(),
  ),
  thumbnailKey: z.string().max(120).nullable().optional(),
  totalBudget: moneyField("Total budget").positive("Total budget harus lebih dari 0"),
  minViewsThreshold: z.coerce.number().int().min(0).max(1_000_000_000),
  maxEarnPerVideo: optionalNumber(z.coerce.number().nonnegative("Cap per video tidak boleh negatif")),
  cutoffMode: z.enum(CUTOFF_MODES),
  cutoffDays: optionalNumber(z.coerce.number().int().min(1).max(365)),
  endDate: z.preprocess(
    (v) => (v === "" || v === undefined || v === null ? null : v),
    z.coerce.date().nullable(),
  ),
  platformRates: z.array(platformRateSchema).min(1, "Minimal satu platform"),
});

export const campaignSchema = campaignBaseSchema.superRefine((val, ctx) => {
  if (val.cutoffMode === "TIME_LIMIT" && !val.cutoffDays) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["cutoffDays"], message: "Isi jumlah hari batas waktu" });
  }
  const enabled = val.platformRates.filter((r) => r.isEnabled);
  if (enabled.length === 0) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["platformRates"], message: "Aktifkan minimal satu platform" });
  }
});
export type CampaignInput = z.infer<typeof campaignSchema>;

export const campaignStatusSchema = z.object({
  status: z.enum(CAMPAIGN_STATUSES),
});
