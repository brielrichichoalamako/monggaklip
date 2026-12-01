import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import {
  CAMPAIGN_STATUS_COLORS,
  CAMPAIGN_STATUS_LABELS,
  PAYOUT_STATUS_COLORS,
  PAYOUT_STATUS_LABELS,
  PLATFORM_COLORS,
  PLATFORM_LABELS,
  SETTLEMENT_MODE_COLORS,
  SETTLEMENT_MODE_LABELS,
  SETTLEMENT_PERIOD_STATUS_COLORS,
  SETTLEMENT_PERIOD_STATUS_LABELS,
  SOCIAL_ACCOUNT_STATUS_COLORS,
  SOCIAL_ACCOUNT_STATUS_LABELS,
  SUBMISSION_STATUS_COLORS,
  SUBMISSION_STATUS_LABELS,
  type BadgeColor,
} from "@/lib/constants";

const COLOR_CLASSES: Record<BadgeColor, string> = {
  slate: "bg-slate-100 text-slate-700 ring-slate-600/10",
  blue: "bg-blue-50 text-blue-700 ring-blue-600/15",
  emerald: "bg-emerald-50 text-emerald-700 ring-emerald-600/15",
  amber: "bg-amber-50 text-amber-700 ring-amber-600/20",
  red: "bg-red-50 text-red-700 ring-red-600/15",
  violet: "bg-violet-50 text-violet-700 ring-violet-600/15",
};

const DOT_CLASSES: Record<BadgeColor, string> = {
  slate: "bg-slate-400",
  blue: "bg-blue-500",
  emerald: "bg-emerald-500",
  amber: "bg-amber-500",
  red: "bg-red-500",
  violet: "bg-violet-500",
};

export function Badge({
  color = "slate",
  dot = false,
  children,
  className,
}: {
  color?: BadgeColor;
  dot?: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 text-[11px] font-medium ring-1 ring-inset",
        COLOR_CLASSES[color],
        className,
      )}
    >
      {dot ? <span className={cn("h-1.5 w-1.5 rounded-full", DOT_CLASSES[color])} aria-hidden /> : null}
      {children}
    </span>
  );
}

type Kind = "submission" | "payout" | "campaign" | "social" | "platform" | "settlementMode" | "period";

const MAPS: Record<Kind, { labels: Record<string, string>; colors: Record<string, BadgeColor> }> = {
  settlementMode: { labels: SETTLEMENT_MODE_LABELS, colors: SETTLEMENT_MODE_COLORS },
  period: { labels: SETTLEMENT_PERIOD_STATUS_LABELS, colors: SETTLEMENT_PERIOD_STATUS_COLORS },
  submission: { labels: SUBMISSION_STATUS_LABELS, colors: SUBMISSION_STATUS_COLORS },
  payout: { labels: PAYOUT_STATUS_LABELS, colors: PAYOUT_STATUS_COLORS },
  campaign: { labels: CAMPAIGN_STATUS_LABELS, colors: CAMPAIGN_STATUS_COLORS },
  social: { labels: SOCIAL_ACCOUNT_STATUS_LABELS, colors: SOCIAL_ACCOUNT_STATUS_COLORS },
  platform: { labels: PLATFORM_LABELS, colors: PLATFORM_COLORS },
};

/** Badge status yang label dan warnanya diambil dari constants (SSOT). */
export function StatusBadge({ kind, value }: { kind: Kind; value: string }) {
  const map = MAPS[kind];
  return (
    <Badge color={map.colors[value] ?? "slate"} dot={kind !== "platform" && kind !== "settlementMode"}>
      {map.labels[value] ?? value}
    </Badge>
  );
}
