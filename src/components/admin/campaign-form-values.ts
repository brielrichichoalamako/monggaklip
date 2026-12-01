import { PLATFORMS, type CutoffMode, type Platform } from "@/lib/constants";
import { toDateInputValue } from "@/lib/format";
import type { CampaignView } from "@/services/campaigns";

export type CampaignFormInitial = {
  id?: string;
  title: string;
  description: string;
  youtubeSourceUrl: string;
  materialsUrl: string;
  thumbnailKey: string | null;
  thumbnailUrl: string | null;
  totalBudget: string;
  minViewsThreshold: string;
  maxEarnPerVideo: string;
  cutoffMode: CutoffMode;
  cutoffDays: string;
  endDate: string;
  usedBudget?: number;
  rates: Record<Platform, { enabled: boolean; cpm: string }>;
};

export const EMPTY_CAMPAIGN: CampaignFormInitial = {
  title: "",
  description: "",
  youtubeSourceUrl: "",
  materialsUrl: "",
  thumbnailKey: null,
  thumbnailUrl: null,
  totalBudget: "",
  minViewsThreshold: "1000",
  maxEarnPerVideo: "",
  cutoffMode: "BUDGET_EXHAUSTED",
  cutoffDays: "",
  endDate: "",
  rates: {
    TIKTOK: { enabled: true, cpm: "15000" },
    INSTAGRAM: { enabled: true, cpm: "12000" },
    YOUTUBE: { enabled: true, cpm: "10000" },
  },
};

export function campaignToFormInitial(c: CampaignView): CampaignFormInitial {
  const rates = { ...EMPTY_CAMPAIGN.rates };
  for (const p of PLATFORMS) {
    const r = c.rates.find((x) => x.platform === p);
    rates[p] = r ? { enabled: r.isEnabled, cpm: String(Math.round(r.cpmRate)) } : { enabled: false, cpm: "0" };
  }
  return {
    id: c.id,
    title: c.title,
    description: c.description,
    youtubeSourceUrl: c.youtubeSourceUrl,
    materialsUrl: c.materialsUrl ?? "",
    thumbnailKey: c.thumbnailKey,
    thumbnailUrl: c.thumbnailKey ? `/api/media/campaigns/${c.id}?v=${c.updatedAt.getTime()}` : null,
    totalBudget: String(Math.round(c.totalBudget)),
    minViewsThreshold: String(c.minViewsThreshold),
    maxEarnPerVideo: c.maxEarnPerVideo === null ? "" : String(Math.round(c.maxEarnPerVideo)),
    cutoffMode: c.cutoffMode,
    cutoffDays: c.cutoffDays ? String(c.cutoffDays) : "14",
    endDate: toDateInputValue(c.endDate),
    usedBudget: c.usedBudget,
    rates,
  };
}
