// SSOT untuk rekomendasi persetujuan views hasil scraper. Fungsi murni, tanpa akses database.

import {
  READING_FLAG_INFO,
  READING_FLAGS,
  READING_REVIEW_THRESHOLDS,
  type ReadingFlag,
  type ReadingRecommendation,
} from "@/lib/constants";
import { shouldPauseForBudget } from "@/lib/finance";

export type ReadingAssessment = {
  flags: ReadingFlag[];
  recommendation: ReadingRecommendation;
};

export function assessReading(params: {
  previousViews: number;
  latestViews: number;
  paidViews: number;
  deltaViews: number;
  rawEarnings: number;
  earnings: number;
  campaignTotalBudget: number;
  campaignUsedBudget: number;
}): ReadingAssessment {
  const t = READING_REVIEW_THRESHOLDS;
  const flags: ReadingFlag[] = [];

  if (params.paidViews === 0 && params.deltaViews >= t.firstReadingViews) {
    flags.push("FIRST_READING_LARGE");
  }

  const gained = params.latestViews - params.previousViews;
  if (params.previousViews > 0 && params.latestViews >= params.previousViews * t.jumpRatio && gained >= t.jumpMinDelta) {
    flags.push("BIG_JUMP");
  }

  if (params.earnings >= t.highPayout) flags.push("HIGH_PAYOUT");

  if (
    shouldPauseForBudget({
      totalBudget: params.campaignTotalBudget,
      usedBudget: params.campaignUsedBudget + params.earnings,
    })
  ) {
    flags.push("BUDGET_NEAR_LIMIT");
  }

  if (params.earnings < params.rawEarnings) flags.push("CAPPED");

  const needsCheck = flags.some((f) => READING_FLAG_INFO[f].level === "warn");
  return { flags, recommendation: needsCheck ? "CHECK" : "APPROVE" };
}

/** Kolom `flags` di database berisi kode dipisah koma. Kode yang tidak dikenal dibuang. */
export function serializeFlags(flags: ReadingFlag[]): string {
  return flags.join(",");
}

export function parseFlags(raw: string | null | undefined): ReadingFlag[] {
  if (!raw) return [];
  const known = new Set<string>(READING_FLAGS);
  return raw.split(",").filter((f): f is ReadingFlag => known.has(f));
}
