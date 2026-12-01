import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PlatformIcon } from "@/components/ui/brand";
import { PLATFORMS, PLATFORM_LABELS } from "@/lib/constants";
import { RichTitle } from "./Highlight";
import { HeroVisual } from "./HeroVisual";
import type { LandingContent } from "@/lib/siteContent/schema";

export type HeroStats = {
  earnings: string;
  views: string;
  campaigns: string;
  clippers: string;
};

export function Hero({
  content,
  statLabels,
  activeCampaigns,
  stats,
}: {
  content: LandingContent["hero"];
  statLabels: LandingContent["stats"];
  activeCampaigns: number;
  stats: HeroStats;
}) {
  const items = [
    { label: statLabels.earnings, value: stats.earnings },
    { label: statLabels.views, value: stats.views },
    { label: statLabels.campaigns, value: stats.campaigns },
    { label: statLabels.clippers, value: stats.clippers },
  ];

  return (
    <section className="relative -mt-[4.25rem] overflow-hidden pt-[4.25rem]">
      {/* Latar: gradient lembut + titik halus */}
      <div className="absolute inset-0 -z-10 bg-gradient-to-b from-blue-50/70 via-white to-white" />
      <div
        className="absolute inset-0 -z-10 opacity-60 [mask-image:radial-gradient(ellipse_at_top,black,transparent_70%)]"
        style={{ backgroundImage: "radial-gradient(#cbd5e1 1px, transparent 1px)", backgroundSize: "22px 22px" }}
      />

      <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 pb-10 pt-6 sm:gap-12 sm:px-6 sm:pb-16 sm:pt-10 lg:grid-cols-[1.1fr_0.9fr] lg:gap-8 lg:pb-24 lg:pt-16">
        <div className="text-center lg:text-left">
          <a
            href="#kampanye"
            className="inline-flex max-w-full items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-tremor-input transition hover:border-slate-300 sm:px-3.5 sm:text-sm"
          >
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-60 motion-safe:animate-ping" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500" />
            </span>
            {activeCampaigns > 0 ? content.badgeLive.replace("{n}", String(activeCampaigns)) : content.badgeIdle}
            <ArrowRight className="h-3.5 w-3.5 text-slate-400" aria-hidden />
          </a>

          <h1 className="mt-5 text-balance text-[2rem] font-semibold leading-[1.1] tracking-tight text-slate-900 xs:text-4xl sm:mt-6 sm:text-5xl sm:leading-[1.08] lg:text-6xl">
            <RichTitle text={content.title} />
          </h1>
          <p className="mx-auto mt-4 max-w-md text-pretty text-base text-slate-500 sm:mt-5 sm:text-lg lg:mx-0">{content.description}</p>

          <div className="mt-6 flex flex-col justify-center gap-3 sm:mt-8 sm:flex-row lg:justify-start">
            <Button asChild size="lg" className="shadow-lg shadow-blue-600/20">
              <Link href="/register">
                {content.primaryCta} <ArrowRight className="h-4 w-4" aria-hidden />
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <a href="#kampanye">{content.secondaryCta}</a>
            </Button>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-sm text-slate-500 sm:mt-8 lg:justify-start">
            {PLATFORMS.map((p) => (
              <span key={p} className="inline-flex items-center gap-2">
                <PlatformIcon platform={p} className="h-4 w-4 text-slate-700" /> {PLATFORM_LABELS[p].split(" ")[0]}
              </span>
            ))}
          </div>
        </div>

        <HeroVisual hero={content} />
      </div>

      {/* Angka ringkas */}
      <div className="mx-auto max-w-6xl px-4 pb-10 sm:px-6 sm:pb-14 lg:pb-20">
        <dl className="grid grid-cols-2 divide-x divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-tremor-card lg:grid-cols-4 lg:divide-y-0">
          {items.map((s) => (
            <div key={s.label} className="min-w-0 px-4 py-4 sm:px-8 sm:py-6">
              <dd className="tabular truncate text-2xl font-semibold tracking-tight text-slate-900 sm:text-3xl lg:text-4xl">{s.value}</dd>
              <dt className="mt-0.5 text-xs text-slate-500 sm:mt-1 sm:text-sm">{s.label}</dt>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
