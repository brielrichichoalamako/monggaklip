"use client";

import Link from "next/link";
import { BarChart } from "@tremor/react";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useNarrow } from "@/components/charts";
import { PlatformIcon } from "@/components/ui/brand";
import { PLATFORM_LABELS, type Platform } from "@/lib/constants";
import { formatIDR } from "@/lib/finance";
import type { LandingContent } from "@/lib/siteContent/schema";
import { SectionHeader } from "./SectionHeader";

const compact = new Intl.NumberFormat("id-ID", { notation: "compact", maximumFractionDigits: 1 });
const SAMPLE_VIEWS = [10_000, 50_000, 100_000, 500_000];

export function EarningsVisual({
  content,
  cpm,
  rates,
}: {
  content: LandingContent["earnings"];
  cpm: number;
  rates: { platform: Platform; top: number | null }[];
}) {
  const narrow = useNarrow();
  const data = SAMPLE_VIEWS.map((v) => ({
    views: `${compact.format(v)} ${content.viewsUnit}`,
    Penghasilan: (v / 1000) * cpm,
  }));
  const example = (100_000 / 1000) * cpm;

  return (
    <section id="penghasilan" className="scroll-mt-20">
      <div className="mx-auto grid max-w-6xl items-center gap-8 px-4 py-12 sm:gap-10 sm:px-6 sm:py-24 lg:grid-cols-2 lg:gap-16">
        <div>
          <SectionHeader align="left" eyebrow={content.eyebrow} title={content.title} description={content.description} />
          <div className="mt-6 rounded-2xl border border-blue-100 bg-gradient-to-br from-blue-50 to-white p-5 text-center sm:mt-8 sm:p-6 sm:text-left">
            <p className="text-sm text-slate-500">{content.exampleLabel}</p>
            <p className="tabular mt-1 text-3xl font-semibold tracking-tight text-blue-600 xs:text-4xl sm:text-5xl">{formatIDR(example)}</p>
          </div>

          <ul className="mt-4 divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white sm:mt-6">
            {rates.map((r) => (
              <li key={r.platform} className="flex items-center justify-between gap-3 px-4 py-3.5 sm:gap-4 sm:px-5">
                <span className="inline-flex items-center gap-3 text-sm font-medium text-slate-900">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-50 text-slate-700">
                    <PlatformIcon platform={r.platform} className="h-4 w-4" />
                  </span>
                  {PLATFORM_LABELS[r.platform]}
                </span>
                <span className="tabular text-sm font-semibold text-slate-900">
                  {r.top ? (
                    <>
                      {formatIDR(r.top)} <span className="font-normal text-slate-400">/ 1.000</span>
                    </>
                  ) : (
                    <span className="font-normal text-slate-400">{content.noRate}</span>
                  )}
                </span>
              </li>
            ))}
          </ul>
        </div>

        <div className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 shadow-tremor-card sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-3 sm:gap-4">
            <div>
              <h3 className="font-semibold tracking-tight text-slate-900">{content.chartTitle}</h3>
              <p className="mt-1 text-sm text-slate-500">
                {formatIDR(cpm)} {content.per}
              </p>
            </div>
            <Button asChild size="sm" variant="outline">
              <Link href="/register">
                {content.cta} <ArrowRight className="h-3.5 w-3.5" aria-hidden />
              </Link>
            </Button>
          </div>
          <BarChart
            className="mt-4 h-60 sm:mt-6 sm:h-72"
            data={data}
            index="views"
            categories={["Penghasilan"]}
            colors={["blue"]}
            valueFormatter={(v) => `Rp${compact.format(v)}`}
            showLegend={false}
            showAnimation
            yAxisWidth={narrow ? 48 : 64}
          />
        </div>
      </div>
    </section>
  );
}
