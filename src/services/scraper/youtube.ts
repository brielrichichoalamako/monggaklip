import "server-only";
import { YOUTUBE_APIFY_ACTOR } from "@/lib/constants";
import { runApifyDataset } from "@/services/scraper/apifyRun";
import { ScraperError, type ScraperAdapter, type ViewReading } from "@/services/scraper/types";

type YouTubeItem = {
  id?: string;
  viewCount?: number | string;
};

function viewCountOf(item: YouTubeItem): number | undefined {
  const raw = item.viewCount;
  const views = typeof raw === "number" ? raw : typeof raw === "string" ? Number.parseInt(raw, 10) : Number.NaN;
  if (!Number.isFinite(views) || views < 0) return undefined;
  return Math.floor(views);
}

/**
 * Views YouTube Shorts dan video lewat Apify (streamers/youtube-scraper). Satu token dengan TikTok dan Instagram.
 * Hanya URL video yang dikirim; transkrip dan AI dimatikan supaya biaya per run tetap kecil.
 */
export const youtubeAdapter: ScraperAdapter = {
  platform: "YOUTUBE",
  provider: "APIFY",

  async fetchViews(target): Promise<ViewReading> {
    const videoUrl = target.videoUrl.trim();
    if (!videoUrl) throw new ScraperError("UPSTREAM_ERROR", "URL video YouTube kosong");

    const items = await runApifyDataset<YouTubeItem>(
      YOUTUBE_APIFY_ACTOR,
      {
        startUrls: [{ url: videoUrl }],
        maxResults: 1,
        transcriptionAndSubtitle: "NONE",
        aiVideoDescription: false,
        aiVideoSummary: false,
      },
      "Apify YouTube scraper",
    );

    // Cocokkan dengan ID video agar tidak tertukar dengan item lain dari hasil yang sama.
    const exact = items.find((item) => item.id === target.videoPlatformId && viewCountOf(item) !== undefined);
    const hit = exact ?? items.find((item) => viewCountOf(item) !== undefined);
    const views = hit ? viewCountOf(hit) : undefined;
    if (views === undefined) {
      throw new ScraperError("NOT_FOUND", "Video YouTube tidak ditemukan atau viewCount tidak tersedia");
    }

    return { views, fetchedAt: new Date(), provider: "APIFY" };
  },
};
