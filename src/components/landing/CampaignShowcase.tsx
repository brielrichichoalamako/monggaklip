"use client";

import Link from "next/link";
import { BarChart } from "@tremor/react";
import { ArrowUpRight } from "lucide-react";
import { CampaignThumb } from "@/components/campaign/CampaignCard";
import { useNarrow } from "@/components/charts";
import { PlatformIcon } from "@/components/ui/brand";
import { Progress } from "@/components/ui/progress";
import { PLATFORMS, PLATFORM_LABELS, type Platform } from "@/lib/constants";
import { formatIDR } from "@/lib/finance";
import { cn } from "@/lib/utils";
import type { LandingContent } from "@/lib/siteContent/schema";

export type LandingCampaign = {
  id: string;
  title: string;
  thumbnailKey: string | null;
  updatedAt: string;
  totalBudget: number;
  usedBudget: number;
  remainingBudget: number;
  budgetRatio: number;
  minViewsThreshold: number;
  endDate: string | null;
  rates: { platform: Platform; cpmRate: number }[];
};

const compact = new Intl.NumberFormat("id-ID", { notation: "compact", maximumFractionDigits: 1 });
const moneyAxis = (value: number) => `Rp${compact.format(value)}`;

export function CampaignShowcase({ campaigns, content }: { campaigns: LandingCampaign[]; content: LandingContent["campaigns"] }) {
  const single = campaigns.length === 1;
  const chartData = PLATFORMS.map((platform) => ({
    platform: PLATFORM_LABELS[platform].split(" ")[0],
    Tarif: Math.max(0, ...campaigns.flatMap((c) => c.rates.filter((r) => r.platform === platform).map((r) => r.cpmRate))),
  }));

  const narrow = useNarrow();

  return (
    <div className={cn("grid gap-5 sm:gap-6", single && "lg:grid-cols-2")}>
      {/* HP: kartu kampanye bisa digeser ke samping (carousel). >= sm: kisi biasa. */}
      <div
        className={cn(
          single
            ? "grid grid-cols-1 gap-5 sm:gap-6"
            : "snap-row -mx-4 gap-3 px-4 pb-2 sm:mx-0 sm:grid sm:snap-none sm:grid-cols-2 sm:gap-6 sm:overflow-visible sm:px-0 sm:pb-0 lg:grid-cols-3",
        )}
      >
        {campaigns.map((c) => {
          const top = Math.max(0, ...c.rates.map((r) => r.cpmRate));
          return (
            <article
              key={c.id}
              className={cn(
                "group flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-tremor-card transition hover:-translate-y-0.5 hover:shadow-tremor-dropdown",
                !single && "w-[82%] shrink-0 max-sm:max-w-[320px] sm:w-auto",
              )}
            >
              <div className="relative">
                <CampaignThumb campaign={{ ...c, updatedAt: new Date(c.updatedAt) }} className={single ? "aspect-[2.2/1]" : "aspect-video"} />
                <span className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full bg-white/95 px-2.5 py-1 text-xs font-medium text-emerald-700 shadow-sm">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> {content.running}
                </span>
              </div>
              <div className="flex flex-1 flex-col p-4 sm:p-5">
                <h3 className="line-clamp-1 font-semibold tracking-tight text-slate-900">{c.title}</h3>
                <p className="mt-2 text-sm text-slate-500">
                  <span className="tabular text-2xl font-semibold tracking-tight text-slate-900">{formatIDR(top)}</span> {content.per}
                </p>
                <div className="mt-3 flex gap-2 text-slate-400">
                  {c.rates.map((r) => (
                    <span key={r.platform} className="flex h-7 w-7 items-center justify-center rounded-lg bg-slate-50 text-slate-600" title={PLATFORM_LABELS[r.platform]}>
                      <PlatformIcon platform={r.platform} className="h-3.5 w-3.5" />
                    </span>
                  ))}
                </div>
                <div className="mt-5">
                  <div className="mb-1.5 flex justify-between text-xs text-slate-500">
                    <span>{content.left}</span>
                    <span className="tabular font-medium text-slate-700">{formatIDR(c.remainingBudget)}</span>
                  </div>
                  <Progress value={c.budgetRatio} tone="blue" />
                </div>
                <Link
                  href={`/dashboard/campaigns/${c.id}`}
                  className="mt-5 inline-flex h-11 items-center justify-center gap-1.5 rounded-xl bg-slate-900 text-sm font-medium text-white transition hover:bg-blue-600"
                >
                  {content.join} <ArrowUpRight className="h-4 w-4" aria-hidden />
                </Link>
              </div>
            </article>
          );
        })}
      </div>

      <aside className={cn("h-fit min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-tremor-card sm:p-6", !single && "lg:grid lg:grid-cols-[240px_1fr] lg:items-center lg:gap-8")}>
        <div>
          <h3 className="font-semibold tracking-tight text-slate-900">{content.chartTitle}</h3>
          <p className="mt-1 text-sm text-slate-500">{content.chartHint}</p>
        </div>
        <div className="mt-4 min-w-0 lg:mt-0">
        <BarChart
          className="h-48"
          data={chartData}
          index="platform"
          categories={["Tarif"]}
          colors={["blue"]}
          valueFormatter={moneyAxis}
          showLegend={false}
          showAnimation
          yAxisWidth={narrow ? 52 : 72}
        />
        </div>
      </aside>
    </div>
  );
}
