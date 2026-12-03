import { z } from "zod";
import { CAMPAIGN_STATUSES, CUTOFF_MODES, PLATFORMS, SETTLEMENT_MODES } from "@/lib/constants";
import { optionalNumber } from "@/lib/validations/helpers";

const moneyField = (label: string) =>
  z.coerce
    .number({ invalid_type_error: `${label} harus angka` })
    .nonnegative(`${label} tidak boleh negatif`)
    .max(1_000_000_000_000, `${label} terlalu besar`);

export const platformRateSchema = z.object({
  platform: z.enum(PLATFORMS),
  cpmRate: moneyField("Tarif"),
  isEnabled: z.boolean(),
});

function optionalHttpUrlField(label: string) {
  return z.preprocess(
    (v) => (typeof v === "string" && v.trim() === "" ? null : v),
    z
      .string()
      .trim()
      .url(`${label} tidak valid`)
      .max(1000, `${label} terlalu panjang`)
      .refine((u) => /^https?:\/\//i.test(u), `${label} harus diawali http:// atau https://`)
      .nullable()
      .optional(),
  );
}

const referenceUrlField = optionalHttpUrlField("Link referensi sosmed");
const appUrlField = optionalHttpUrlField("Link game / aplikasi / web");

const materialsUrlField = z.preprocess(
  (v) => (typeof v === "string" && v.trim() === "" ? null : v),
  z
    .string()
    .trim()
    .url("Link folder bahan tidak valid")
    .max(1000)
    .refine((u) => /^https:\/\//i.test(u), "Link bahan harus https")
    .nullable()
    .optional(),
);

const maxEarnField = optionalNumber(
  z.coerce
    .number({ invalid_type_error: "Batas pendapatan per video harus angka" })
    .nonnegative("Batas pendapatan per video tidak boleh negatif")
    .max(1_000_000_000_000, "Batas pendapatan per video terlalu besar"),
);

const maxViewsField = optionalNumber(
  z.coerce
    .number({ invalid_type_error: "Batas views per video harus angka" })
    .int("Batas views per video harus bilangan bulat")
    .min(1, "Batas views per video minimal 1")
    .max(1_000_000_000, "Batas views per video terlalu besar"),
);

const endDateField = z.preprocess(
  (v) => (v === "" || v === undefined || v === null ? null : v),
  z.coerce.date().nullable(),
);

export const campaignBaseSchema = z.object({
  title: z.string().trim().min(3, "Judul minimal 3 karakter").max(150),
  description: z.string().trim().min(10, "Deskripsi minimal 10 karakter").max(5000),
  youtubeSourceUrl: referenceUrlField,
  appUrl: appUrlField,
  materialsUrl: materialsUrlField,
  thumbnailKey: z.string().max(120).nullable().optional(),
  totalBudget: moneyField("Total budget").positive("Total budget harus lebih dari 0"),
  minViewsThreshold: z.coerce.number().int().min(0).max(1_000_000_000),
  maxEarnPerVideo: maxEarnField,
  maxViewsPerVideo: maxViewsField,
  cutoffMode: z.enum(CUTOFF_MODES),
  settlementMode: z.enum(SETTLEMENT_MODES, { errorMap: () => ({ message: "Pilih cara pembayaran" }) }).default("MONTHLY"),
  cutoffDays: optionalNumber(z.coerce.number().int().min(1).max(365)),
  endDate: endDateField,
  platformRates: z.array(platformRateSchema).min(1, "Minimal satu platform"),
});

export const campaignSchema = campaignBaseSchema.superRefine((val, ctx) => {
  if (val.cutoffMode === "TIME_LIMIT" && !val.cutoffDays) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["cutoffDays"], message: "Isi jumlah hari batas waktu" });
  }
  if (val.maxViewsPerVideo != null && val.maxViewsPerVideo < val.minViewsThreshold) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["maxViewsPerVideo"],
      message: "Batas views per video tidak boleh lebih kecil dari minimum views agar dibayar",
    });
  }
  const enabled = val.platformRates.filter((r) => r.isEnabled);
  if (enabled.length === 0) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["platformRates"], message: "Aktifkan minimal satu platform" });
  }
});
export type CampaignInput = z.infer<typeof campaignSchema>;

/** Skema longgar untuk menyimpan kampanye sebagai draft (cukup judul terisi). */
export const campaignDraftSchema = z
  .object({
    title: z.string().trim().min(1, "Isi judul kampanye untuk menyimpan draft").max(150),
    description: z.preprocess((v) => (typeof v === "string" ? v : ""), z.string().trim().max(5000)),
    youtubeSourceUrl: referenceUrlField,
    appUrl: appUrlField,
    materialsUrl: materialsUrlField,
    thumbnailKey: z.string().max(120).nullable().optional(),
    totalBudget: z.preprocess((v) => (v === "" || v === undefined || v === null ? 0 : v), moneyField("Total budget")),
    minViewsThreshold: z.preprocess(
      (v) => (v === "" || v === undefined || v === null ? 0 : v),
      z.coerce.number().int().min(0).max(1_000_000_000),
    ),
    maxEarnPerVideo: maxEarnField,
    maxViewsPerVideo: maxViewsField,
    cutoffMode: z.enum(CUTOFF_MODES).default("BUDGET_EXHAUSTED"),
    settlementMode: z.enum(SETTLEMENT_MODES).default("MONTHLY"),
    cutoffDays: optionalNumber(z.coerce.number().int().min(1).max(365)),
    endDate: endDateField,
    platformRates: z.array(platformRateSchema).default([]),
  })
  .superRefine((val, ctx) => {
    if (val.maxViewsPerVideo != null && val.maxViewsPerVideo < val.minViewsThreshold) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["maxViewsPerVideo"],
        message: "Batas views per video tidak boleh lebih kecil dari minimum views agar dibayar",
      });
    }
  });
export type CampaignDraftInput = z.infer<typeof campaignDraftSchema>;

export const campaignStatusSchema = z.object({
  status: z.enum(CAMPAIGN_STATUSES),
});
