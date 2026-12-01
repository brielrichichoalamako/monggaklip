import { z } from "zod";

/**
 * Bentuk konten landing + merek yang bisa diubah admin (SSOT).
 * Dipakai oleh: default (defaults.ts), validasi API simpan, form admin, dan komponen landing.
 * Aman diimpor dari Client Component (tidak ada kode server di sini).
 */

/** Object key gambar situs. Harus cocok dengan pola di lib/storage/media.ts. */
export const SITE_IMAGE_KEY_PATTERN = /^site\/\d{4}\/\d{2}\/[a-f0-9]{32}\.webp$/;

const text = (max: number) => z.string().trim().min(1, "Tidak boleh kosong").max(max, `Maksimal ${max} karakter`);
const longText = (max: number) => z.string().trim().min(1, "Tidak boleh kosong").max(max, `Maksimal ${max} karakter`);
const imageKey = z.string().regex(SITE_IMAGE_KEY_PATTERN, "Gambar tidak valid").nullable();

/** Tautan internal (#bagian, /halaman) atau https penuh. */
const href = z
  .string()
  .trim()
  .min(1, "Tautan wajib diisi")
  .max(300)
  .refine((v) => /^(#|\/|https:\/\/|mailto:)/.test(v), "Tautan harus diawali #, /, https://, atau mailto:");

const link = z.object({ href, label: text(30) });

export const STEP_IDS = ["join", "post", "earn"] as const;
export const BENEFIT_IDS = ["pay", "views", "proof", "safe"] as const;

export const brandSchema = z.object({
  name: text(40),
  /** Logo gambar. Kosong = pakai ikon bawaan. */
  logoKey: imageKey,
  /** Tampilkan nama di samping logo. Matikan jika logo sudah memuat nama. */
  showName: z.boolean(),
});

export const seoSchema = z.object({
  title: text(70),
  description: longText(200),
});

export const navSchema = z.object({
  links: z.array(link).max(6, "Maksimal 6 menu"),
  login: text(20),
  register: text(24),
});

export const heroSchema = z.object({
  badgeLive: text(60), // {n} = jumlah kampanye berjalan
  badgeIdle: text(60),
  title: text(120),
  description: longText(220),
  primaryCta: text(24),
  secondaryCta: text(24),
  /** Gambar di layar mockup HP. Kosong = tampilan bawaan. */
  mockupKey: imageKey,
  visual: z.object({
    viewsBadge: text(24),
    balanceLabel: text(16),
    balanceValue: text(20),
    todayViews: text(20),
    todayLabel: text(16),
  }),
});

export const statsSchema = z.object({
  earnings: text(40),
  views: text(40),
  campaigns: text(40),
  clippers: text(40),
});

export const stepsSchema = z.object({
  eyebrow: text(30),
  title: text(100),
  items: z
    .array(
      z.object({
        id: z.enum(STEP_IDS),
        title: text(40),
        body: longText(140),
        /** Gambar ilustrasi langkah. Kosong = ilustrasi bawaan. */
        imageKey,
      }),
    )
    .length(STEP_IDS.length),
  /** Teks di dalam ilustrasi bawaan. */
  art: z.object({
    approved: text(20),
    balanceLabel: text(16),
    balanceValue: text(20),
    withdraw: text(24),
  }),
});

export const campaignsSchema = z.object({
  eyebrow: text(30),
  title: text(100),
  description: longText(160),
  cta: text(30),
  join: text(20),
  running: text(20),
  per: text(30),
  left: text(30),
  chartTitle: text(40),
  chartHint: text(80),
  emptyTitle: text(60),
  emptyBody: longText(120),
  emptyCta: text(30),
});

export const earningsSchema = z.object({
  eyebrow: text(30),
  title: text(100),
  description: longText(160),
  exampleLabel: text(40),
  chartTitle: text(40),
  per: text(30),
  noRate: text(30),
  cta: text(20),
  viewsUnit: text(20),
});

export const benefitsSchema = z.object({
  eyebrow: text(30),
  title: text(100),
  items: z
    .array(z.object({ id: z.enum(BENEFIT_IDS), title: text(40), body: longText(120) }))
    .length(BENEFIT_IDS.length),
});

export const faqSchema = z.object({
  eyebrow: text(30),
  title: text(100),
  items: z.array(z.object({ q: text(140), a: longText(600) })).min(1, "Minimal 1 pertanyaan").max(15, "Maksimal 15 pertanyaan"),
});

export const ctaSchema = z.object({
  title: text(100),
  description: longText(160),
  primary: text(24),
  secondary: text(24),
});

export const footerSchema = z.object({
  tagline: text(120),
  links: z.array(link).max(8, "Maksimal 8 tautan"),
  /** Teks setelah tahun. Contoh: "Mongga Klip. Semua hak dilindungi." */
  copyright: text(80),
});

export const landingContentSchema = z.object({
  brand: brandSchema,
  seo: seoSchema,
  nav: navSchema,
  hero: heroSchema,
  stats: statsSchema,
  steps: stepsSchema,
  campaigns: campaignsSchema,
  earnings: earningsSchema,
  benefits: benefitsSchema,
  faq: faqSchema,
  cta: ctaSchema,
  footer: footerSchema,
});

export type LandingContent = z.infer<typeof landingContentSchema>;
export type LandingSection = keyof LandingContent;
export const LANDING_SECTIONS = Object.keys(landingContentSchema.shape) as LandingSection[];

/** Merek yang sudah siap pakai di komponen (URL gambar sudah jadi). */
export type BrandView = { name: string; logoUrl: string | null; showName: boolean };
