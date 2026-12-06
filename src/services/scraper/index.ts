import "server-only";
import type { Platform } from "@/lib/constants";
import { getSecret } from "@/lib/integrationSecrets";
import { facebookAdapter } from "@/services/scraper/facebook";
import { instagramAdapter } from "@/services/scraper/instagram";
import { tiktokAdapter } from "@/services/scraper/tiktok";
import { youtubeAdapter } from "@/services/scraper/youtube";
import { ScraperError, type ScraperAdapter } from "@/services/scraper/types";

/**
 * Registry adapter. Satu platform = satu adapter. Semua adapter memakai Apify (APIFY_TOKEN).
 */

const registry: Record<Platform, ScraperAdapter> = {
  YOUTUBE: youtubeAdapter,
  TIKTOK: tiktokAdapter,
  INSTAGRAM: instagramAdapter,
  FACEBOOK: facebookAdapter,
};

/** Mengembalikan adapter untuk platform. */
export function getScraperAdapter(platform: Platform): ScraperAdapter {
  const adapter = registry[platform];
  if (!adapter) throw new ScraperError("NOT_CONFIGURED", `Platform ${platform} tidak dikenal`);
  return adapter;
}

/** Cek untuk UI admin dan sinkronisasi: semua platform memakai satu token Apify. */
export async function isPlatformScrapable(platform: Platform): Promise<boolean> {
  if (!(platform in registry)) return false;
  return Boolean(await getSecret("APIFY_TOKEN"));
}

export { ScraperError } from "@/services/scraper/types";
export type { ScraperAdapter, ViewReading } from "@/services/scraper/types";
