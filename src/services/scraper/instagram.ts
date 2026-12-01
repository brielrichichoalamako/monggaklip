import "server-only";
import { INSTAGRAM_APIFY_ACTOR } from "@/lib/constants";
import { runApifyDataset } from "@/services/scraper/apifyRun";
import { ScraperError, type ScraperAdapter, type ViewReading } from "@/services/scraper/types";

type InstagramItem = {
  videoPlayCount?: number | string;
  videoViewCount?: number | string;
  error?: string;
  errorCode?: string;
};

/** Plays dulu (angka yang tampil sebagai views Reels), lalu videoViewCount. */
function viewsOf(item: InstagramItem): number | undefined {
  if (item.error || item.errorCode) return undefined;
  const raw = item.videoPlayCount ?? item.videoViewCount;
  const views = typeof raw === "number" ? raw : typeof raw === "string" ? Number.parseInt(raw, 10) : Number.NaN;
  if (!Number.isFinite(views) || views < 0) return undefined;
  return Math.floor(views);
}

/**
 * Views Reels lewat apify/instagram-scraper.
 * Satu URL reel, satu hasil, tanpa komentar atau unduhan.
 */
export const instagramAdapter: ScraperAdapter = {
  platform: "INSTAGRAM",
  provider: "APIFY",

  async fetchViews(target): Promise<ViewReading> {
    const reelUrl = target.videoUrl.trim();
    if (!reelUrl) throw new ScraperError("UPSTREAM_ERROR", "URL Reel Instagram kosong");

    const items = await runApifyDataset<InstagramItem>(
      INSTAGRAM_APIFY_ACTOR,
      {
        resultsType: "reels",
        directUrls: [reelUrl],
        resultsLimit: 1,
      },
      "Apify Instagram scraper",
    );

    const hit = items.find((item) => viewsOf(item) !== undefined);
    const views = hit ? viewsOf(hit) : undefined;
    if (views === undefined) {
      throw new ScraperError("NOT_FOUND", "Reel Instagram tidak ditemukan atau jumlah putar tidak tersedia");
    }

    return { views, fetchedAt: new Date(), provider: "APIFY" };
  },
};
