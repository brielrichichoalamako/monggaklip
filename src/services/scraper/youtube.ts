import "server-only";
import { optionalEnv } from "@/lib/env";
import { ScraperError, type ScraperAdapter, type ViewReading } from "@/services/scraper/types";

/**
 * YouTube Data API v3: videos.list (part=statistics). Biaya kuota Google sekitar 1 unit per panggilan,
 * jauh lebih murah dibanding RapidAPI/Apify, sehingga platform ini boleh otomatis.
 */
export const youtubeAdapter: ScraperAdapter = {
  platform: "YOUTUBE",
  provider: "YOUTUBE_DATA_API",

  async fetchViews(videoId: string): Promise<ViewReading> {
    const apiKey = optionalEnv("YOUTUBE_API_KEY");
    if (!apiKey) throw new ScraperError("NOT_CONFIGURED", "YOUTUBE_API_KEY belum diisi");

    const url = new URL("https://www.googleapis.com/youtube/v3/videos");
    url.searchParams.set("part", "statistics");
    url.searchParams.set("id", videoId);
    url.searchParams.set("key", apiKey);

    let res: Response;
    try {
      res = await fetch(url, { signal: AbortSignal.timeout(10_000), cache: "no-store" });
    } catch {
      throw new ScraperError("TIMEOUT", "YouTube API tidak merespons");
    }

    if (res.status === 403 || res.status === 429) {
      throw new ScraperError("RATE_LIMITED", `YouTube API membatasi permintaan (status ${res.status})`);
    }
    if (!res.ok) {
      throw new ScraperError("UPSTREAM_ERROR", `YouTube API status ${res.status}`);
    }

    const body = (await res.json()) as {
      items?: Array<{ statistics?: { viewCount?: string } }>;
    };
    const viewCount = body.items?.[0]?.statistics?.viewCount;
    if (viewCount === undefined) {
      throw new ScraperError("NOT_FOUND", "Video tidak ditemukan atau statistik disembunyikan");
    }

    const views = Number.parseInt(viewCount, 10);
    if (!Number.isFinite(views) || views < 0) {
      throw new ScraperError("UPSTREAM_ERROR", "Format viewCount tidak valid");
    }

    return { views, fetchedAt: new Date(), provider: "YOUTUBE_DATA_API" };
  },
};
