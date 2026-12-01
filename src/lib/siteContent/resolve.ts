import { DEFAULT_LANDING_CONTENT } from "./defaults";
import { LANDING_SECTIONS, landingContentSchema, type BrandView, type LandingContent, type LandingSection } from "./schema";

/** URL publik gambar situs. `v` = object key, sudah unik per unggahan sehingga aman di-cache lama. */
export function siteImageUrl(key: string | null | undefined): string | null {
  return key ? `/api/media/site?key=${encodeURIComponent(key)}` : null;
}

export function toBrandView(brand: LandingContent["brand"]): BrandView {
  return { name: brand.name, logoUrl: siteImageUrl(brand.logoKey), showName: brand.showName };
}

/**
 * Gabungkan data tersimpan (parsial / mungkin rusak) ke default, per bagian.
 * Bagian yang tidak lolos validasi jatuh ke default supaya halaman publik tidak pernah rusak.
 */
export function resolveLandingContent(stored: unknown): LandingContent {
  const raw = stored && typeof stored === "object" && !Array.isArray(stored) ? (stored as Record<string, unknown>) : {};
  const out = { ...DEFAULT_LANDING_CONTENT } as Record<LandingSection, unknown>;

  for (const section of LANDING_SECTIONS) {
    const candidate = raw[section];
    if (candidate === undefined) continue;
    const merged = mergeDeep(DEFAULT_LANDING_CONTENT[section], candidate);
    const parsed = landingContentSchema.shape[section].safeParse(merged);
    if (parsed.success) out[section] = parsed.data;
  }
  return out as LandingContent;
}

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

/** Objek digabung rekursif; array dan nilai primitif diganti utuh oleh data tersimpan. */
function mergeDeep(base: unknown, override: unknown): unknown {
  if (isPlainObject(base) && isPlainObject(override)) {
    const out: Record<string, unknown> = { ...base };
    for (const key of Object.keys(override)) out[key] = mergeDeep(base[key], override[key]);
    return out;
  }
  return override === undefined ? base : override;
}

/** Ganti token {nama} di teks. Token tak dikenal dibiarkan apa adanya. */
export function fillTokens(text: string, values: Record<string, string>): string {
  return text.replace(/\{([a-z_]+)\}/g, (match, name: string) => values[name] ?? match);
}

/** Kumpulkan semua object key gambar di konten (untuk membersihkan file yang tidak dipakai lagi). */
export function collectImageKeys(content: LandingContent): string[] {
  const keys = [content.brand.logoKey, content.hero.mockupKey, ...content.steps.items.map((s) => s.imageKey)];
  return keys.filter((k): k is string => Boolean(k));
}
