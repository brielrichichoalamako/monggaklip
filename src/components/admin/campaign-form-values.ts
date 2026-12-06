import { PLATFORMS, type CampaignStatus, type CutoffMode, type Platform, type SettlementMode } from "@/lib/constants";
import { toDateInputValue } from "@/lib/format";
import type { CampaignView } from "@/services/campaigns";

export type CampaignFormInitial = {
  id?: string;
  status?: CampaignStatus;
  title: string;
  description: string;
  youtubeSourceUrl: string;
  appUrl: string;
  materialsUrl: string;
  thumbnailKey: string | null;
  thumbnailUrl: string | null;
  totalBudget: string;
  minViewsThreshold: string;
  maxEarnPerVideo: string;
  maxViewsPerVideo: string;
  cutoffMode: CutoffMode;
  cutoffDays: string;
  endDate: string;
  settlementMode: SettlementMode;
  /** Cara pembayaran terkunci setelah ada pendapatan tercatat. */
  settlementLocked?: boolean;
  usedBudget?: number;
  rates: Record<Platform, { enabled: boolean; cpm: string }>;
};

export const EMPTY_CAMPAIGN: CampaignFormInitial = {
  title: "",
  description: "",
  youtubeSourceUrl: "",
  appUrl: "",
  materialsUrl: "",
  thumbnailKey: null,
  thumbnailUrl: null,
  totalBudget: "",
  minViewsThreshold: "1000",
  maxEarnPerVideo: "",
  maxViewsPerVideo: "",
  cutoffMode: "BUDGET_EXHAUSTED",
  cutoffDays: "",
  endDate: "",
  settlementMode: "MONTHLY",
  rates: {
    TIKTOK: { enabled: true, cpm: "15000" },
    INSTAGRAM: { enabled: true, cpm: "12000" },
    YOUTUBE: { enabled: true, cpm: "10000" },
    FACEBOOK: { enabled: false, cpm: "0" },
  },
};

export function campaignToFormInitial(c: CampaignView, settlementLocked = false): CampaignFormInitial {
  const rates = { ...EMPTY_CAMPAIGN.rates };
  for (const p of PLATFORMS) {
    const r = c.rates.find((x) => x.platform === p);
    rates[p] = r ? { enabled: r.isEnabled, cpm: String(Math.round(r.cpmRate)) } : { enabled: false, cpm: "0" };
  }
  return {
    id: c.id,
    status: c.status,
    title: c.title,
    description: c.description,
    youtubeSourceUrl: c.youtubeSourceUrl ?? "",
    appUrl: c.appUrl ?? "",
    materialsUrl: c.materialsUrl ?? "",
    thumbnailKey: c.thumbnailKey,
    thumbnailUrl: c.thumbnailKey ? `/api/media/campaigns/${c.id}?v=${c.updatedAt.getTime()}` : null,
    totalBudget: c.status === "DRAFT" && c.totalBudget === 0 ? "" : String(Math.round(c.totalBudget)),
    minViewsThreshold: String(c.minViewsThreshold),
    maxEarnPerVideo: c.maxEarnPerVideo === null ? "" : String(Math.round(c.maxEarnPerVideo)),
    maxViewsPerVideo: c.maxViewsPerVideo === null ? "" : String(c.maxViewsPerVideo),
    cutoffMode: c.cutoffMode,
    cutoffDays: c.cutoffDays ? String(c.cutoffDays) : "14",
    endDate: toDateInputValue(c.endDate),
    settlementMode: "MONTHLY",
    settlementLocked,
    usedBudget: c.usedBudget,
    rates,
  };
}
