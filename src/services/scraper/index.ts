import "server-only";
import { optionalEnv } from "@/lib/env";
import type { Platform } from "@/lib/constants";
import { youtubeAdapter } from "@/services/scraper/youtube";
import { ScraperError, type ScraperAdapter } from "@/services/scraper/types";

/**
 * Registry adapter. Satu platform = satu adapter. Menambah provider baru cukup
 * membuat file adapter dan mendaftarkannya di sini.
 *
 * TikTok & Instagram: provider (RapidAPI / Apify) belum dipilih, jadi adapter-nya
 * sengaja menolak dengan NOT_CONFIGURED. Dengan begitu tidak ada kuota yang terpotong
 * dan admin tetap bisa mengisi views manual.
 */

function notConfiguredAdapter(platform: Platform, label: string): ScraperAdapter {
  return {
    platform,
    provider: optionalEnv("RAPIDAPI_KEY") ? "RAPIDAPI" : "APIFY",
    async fetchViews() {
      throw new ScraperError(
        "NOT_CONFIGURED",
        `${label}: adapter provider belum diaktifkan. Pakai input views manual atau pilih provider.`,
      );
    },
  };
}

const registry: Record<Platform, ScraperAdapter> = {
  YOUTUBE: youtubeAdapter,
  TIKTOK: notConfiguredAdapter("TIKTOK", "TikTok"),
  INSTAGRAM: notConfiguredAdapter("INSTAGRAM", "Instagram Reels"),
};

/** Mengembalikan adapter untuk platform, atau melempar NOT_CONFIGURED sebelum kuota dipotong. */
export function getScraperAdapter(platform: Platform): ScraperAdapter {
  const adapter = registry[platform];
  if (!adapter) throw new ScraperError("NOT_CONFIGURED", `Platform ${platform} tidak dikenal`);
  return adapter;
}

/** Cek ringan untuk UI admin: apakah platform punya kredensial yang terpasang. */
export function isPlatformScrapable(platform: Platform): boolean {
  if (platform === "YOUTUBE") return Boolean(optionalEnv("YOUTUBE_API_KEY"));
  return false;
}

export { ScraperError } from "@/services/scraper/types";
export type { ScraperAdapter, ViewReading } from "@/services/scraper/types";
