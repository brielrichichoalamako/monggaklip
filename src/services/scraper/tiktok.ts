import "server-only";
import { TIKTOK_APIFY_ACTOR } from "@/lib/constants";
import { runApifyDataset } from "@/services/scraper/apifyRun";
import { ScraperError, type ScraperAdapter, type ViewReading } from "@/services/scraper/types";

type TikTokItem = {
  playCount?: number | string;
  errorCode?: string;
};

function playCountOf(item: TikTokItem): number | undefined {
  const raw = item.playCount;
  const views = typeof raw === "number" ? raw : typeof raw === "string" ? Number.parseInt(raw, 10) : Number.NaN;
  if (!Number.isFinite(views) || views < 0) return undefined;
  return Math.floor(views);
}

/**
 * Views TikTok lewat clockworks/tiktok-scraper.
 * Hanya URL video yang dikirim, tanpa unduhan atau komentar.
 */
export const tiktokAdapter: ScraperAdapter = {
  platform: "TIKTOK",
  provider: "APIFY",

  async fetchViews(target): Promise<ViewReading> {
    const postUrl = target.videoUrl.trim();
    if (!postUrl) throw new ScraperError("UPSTREAM_ERROR", "URL video TikTok kosong");

    const items = await runApifyDataset<TikTokItem>(
      TIKTOK_APIFY_ACTOR,
      {
        postURLs: [postUrl],
        resultsPerPage: 1,
        scrapeRelatedVideos: false,
        shouldDownloadVideos: false,
        shouldDownloadCovers: false,
        shouldDownloadSlideshowImages: false,
        shouldDownloadAvatars: false,
        shouldDownloadMusicCovers: false,
        downloadSubtitlesOptions: "NEVER_DOWNLOAD_SUBTITLES",
        commentsPerPost: 0,
        proxyCountryCode: "None",
      },
      "Apify TikTok scraper",
    );

    const hit = items.find((item) => !item.errorCode && playCountOf(item) !== undefined);
    const views = hit ? playCountOf(hit) : undefined;
    if (views === undefined) {
      throw new ScraperError("NOT_FOUND", "Video TikTok tidak ditemukan atau playCount tidak tersedia");
    }

    return { views, fetchedAt: new Date(), provider: "APIFY" };
  },
};
