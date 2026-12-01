import type { Platform, ScrapeProvider } from "@/lib/constants";

export type ViewReading = {
  views: number;
  fetchedAt: Date;
  provider: ScrapeProvider;
};

export type ScrapeTarget = {
  videoPlatformId: string;
  videoUrl: string;
};

export interface ScraperAdapter {
  readonly platform: Platform;
  readonly provider: ScrapeProvider;
  /** Ambil jumlah views terbaru. Lempar ScraperError jika gagal. */
  fetchViews(target: ScrapeTarget): Promise<ViewReading>;
}

export type ScraperErrorCode = "NOT_CONFIGURED" | "NOT_FOUND" | "RATE_LIMITED" | "UPSTREAM_ERROR" | "TIMEOUT";

export class ScraperError extends Error {
  constructor(
    public readonly code: ScraperErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "ScraperError";
  }
}
