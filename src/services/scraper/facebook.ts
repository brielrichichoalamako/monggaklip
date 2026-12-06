import "server-only";
import { FACEBOOK_APIFY_ACTOR } from "@/lib/constants";
import { runApifyDataset } from "@/services/scraper/apifyRun";
import { ScraperError, type ScraperAdapter } from "@/services/scraper/types";

type FacebookItem = { id?: string; viewCount?: number | null };

export const facebookAdapter: ScraperAdapter = {
  platform: "FACEBOOK",
  provider: "APIFY",

  async fetchViews(target) {
    const items = await runApifyDataset<FacebookItem>(
      FACEBOOK_APIFY_ACTOR,
      {
        startUrls: [target.videoUrl],
        maxItems: 1,
        includeDetails: false,
        maxComments: 0,
        includeTranscript: false,
        telemetry: false,
      },
      "Apify Facebook Reels scraper",
    );

    // viewCount adalah angka tayangan; playCount juga mencakup pemutaran ulang.
    const views = items.find((item) => item?.id === target.videoPlatformId)?.viewCount;
    if (typeof views !== "number" || !Number.isInteger(views) || views < 0 || views > 2_147_483_647) {
      throw new ScraperError("NOT_FOUND", "Reel Facebook tidak ditemukan atau jumlah tayangan tidak tersedia");
    }

    return { views, fetchedAt: new Date(), provider: "APIFY" };
  },
};
