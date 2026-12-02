"use client";

import { useEffect, useId, useState } from "react";
import { AreaChart, BarList, DonutChart, Legend } from "@tremor/react";
import {
  Area,
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipProps,
} from "recharts";
import { formatIDR, formatInt } from "@/lib/finance";
import { TERMS } from "@/lib/constants";
import { cn } from "@/lib/utils";

/** True di layar HP (< 640px): chart memakai sumbu lebih ringkas. */
export function useNarrow() {
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 639px)");
    const update = () => setNarrow(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);
  return narrow;
}

// Pembungkus client untuk chart Tremor. Formatter berupa fungsi tidak bisa dikirim
// dari Server Component, jadi dipilih lewat prop string `format`.

type Format = "money" | "int";

const compactIdr = new Intl.NumberFormat("id-ID", { notation: "compact", maximumFractionDigits: 1 });

function fmt(format: Format) {
  return (v: number) => (format === "money" ? formatIDR(v) : formatInt(v));
}

function axisFmt(format: Format) {
  return (v: number) => (format === "money" ? `Rp${compactIdr.format(v)}` : compactIdr.format(v));
}

export function TrendChart({
  data,
  categories,
  colors = ["blue", "emerald"],
  format = "money",
  className = "h-72",
}: {
  data: Record<string, string | number>[];
  categories: string[];
  colors?: string[];
  format?: Format;
  className?: string;
}) {
  const narrow = useNarrow();
  return (
    <AreaChart
      className={className}
      data={data}
      index="label"
      categories={categories}
      colors={colors}
      valueFormatter={axisFmt(format)}
      showAnimation
      curveType="monotone"
      yAxisWidth={narrow ? (format === "money" ? 52 : 36) : format === "money" ? 72 : 56}
      startEndOnly={narrow}
      showLegend={categories.length > 1}
    />
  );
}

export function Donut({
  data,
  format = "int",
  colors = ["slate", "violet", "red"],
  className = "h-44",
}: {
  data: { name: string; value: number }[];
  format?: Format;
  colors?: string[];
  className?: string;
}) {
  const hasData = data.some((d) => d.value > 0);
  return (
    <div className="flex flex-col items-center gap-4">
      <DonutChart
        className={className}
        data={hasData ? data : [{ name: "Belum ada data", value: 1 }]}
        category="value"
        index="name"
        colors={hasData ? colors : ["slate"]}
        valueFormatter={hasData ? fmt(format) : () => "0"}
        showAnimation
        variant="donut"
      />
      <Legend categories={data.map((d) => d.name)} colors={colors} className="justify-center" />
    </div>
  );
}

// ---------- Grafik performa: views (batang), pendapatan (area), perkiraan (garis putus-putus) ----------

export type PerformanceChartPoint = {
  key: string;
  label: string;
  views: number;
  earned: number;
  estimate: number;
  estimateViews: number;
  projected: number | null;
};

const CHART_COLORS = {
  views: "#bfdbfe", // blue-200
  viewsActive: "#93c5fd", // blue-300
  earned: "#10b981", // emerald-500
  estimate: "#f59e0b", // amber-500
  grid: "#f1f5f9", // slate-100
  axis: "#94a3b8", // slate-400
};

function LegendSwatch({ kind }: { kind: "views" | "earned" | "estimate" }) {
  if (kind === "views") return <span className="h-2.5 w-2.5 rounded-[3px]" style={{ background: CHART_COLORS.viewsActive }} aria-hidden />;
  if (kind === "earned") return <span className="h-0.5 w-4 rounded-full" style={{ background: CHART_COLORS.earned }} aria-hidden />;
  return (
    <span
      className="h-0.5 w-4"
      style={{ backgroundImage: `linear-gradient(to right, ${CHART_COLORS.estimate} 60%, transparent 0)`, backgroundSize: "6px 2px" }}
      aria-hidden
    />
  );
}

export function PerformanceLegend({ showEstimate = true, className }: { showEstimate?: boolean; className?: string }) {
  return (
    <ul className={cn("flex flex-wrap items-center gap-x-4 gap-y-1.5 text-tremor-label text-slate-500", className)}>
      <li className="inline-flex items-center gap-1.5">
        <LegendSwatch kind="views" /> {TERMS.viewsChecked}
      </li>
      <li className="inline-flex items-center gap-1.5">
        <LegendSwatch kind="earned" /> {TERMS.earned}
      </li>
      {showEstimate ? (
        <li className="inline-flex items-center gap-1.5">
          <LegendSwatch kind="estimate" /> {TERMS.estimate}
        </li>
      ) : null}
    </ul>
  );
}

function PerformanceTooltip({ active, payload }: TooltipProps<number, string>) {
  if (!active || !payload?.length) return null;
  const p = payload[0]?.payload as PerformanceChartPoint | undefined;
  if (!p) return null;
  return (
    <div className="min-w-[172px] rounded-xl border border-slate-200 bg-white/95 p-2.5 text-tremor-label shadow-tremor-dropdown backdrop-blur sm:min-w-[200px] sm:p-3">
      <p className="mb-1.5 font-medium text-slate-900 sm:mb-2">{p.label}</p>
      <dl className="space-y-1.5">
        <div className="flex items-center justify-between gap-4">
          <dt className="inline-flex items-center gap-1.5 text-slate-500">
            <LegendSwatch kind="views" /> Views
          </dt>
          <dd className="tabular font-medium text-slate-900">{formatInt(p.views)}</dd>
        </div>
        <div className="flex items-center justify-between gap-4">
          <dt className="inline-flex items-center gap-1.5 text-slate-500">
            <LegendSwatch kind="earned" /> Pendapatan
          </dt>
          <dd className="tabular font-medium text-emerald-700">{formatIDR(p.earned)}</dd>
        </div>
        {p.estimate > 0 ? (
          <div className="mt-1 border-t border-dashed border-slate-200 pt-1.5">
            <div className="flex items-center justify-between gap-4">
              <dt className="inline-flex items-center gap-1.5 text-slate-500">
                <LegendSwatch kind="estimate" /> Perkiraan
              </dt>
              <dd className="tabular font-medium text-amber-700">+{formatIDR(p.estimate)}</dd>
            </div>
            <p className="mt-0.5 text-right text-[11px] text-slate-400">{formatInt(p.estimateViews)} views menunggu verifikasi</p>
          </div>
        ) : null}
      </dl>
    </div>
  );
}

/** Grafik gabungan views dan pendapatan. Perkiraan digambar putus-putus agar tidak dikira sudah masuk saldo. */
export function PerformanceChart({ data, className = "h-72" }: { data: PerformanceChartPoint[]; className?: string }) {
  const narrow = useNarrow();
  const gradientId = useId().replace(/:/g, "");
  const hasEstimate = data.some((d) => d.estimate > 0);
  const hasData = data.some((d) => d.views > 0 || d.earned > 0 || d.estimate > 0);

  return (
    <div className={cn("relative w-full", className)}>
      {!hasData ? (
        <div className="absolute inset-0 z-10 flex items-center justify-center">
          <p className="rounded-full bg-white/90 px-3 py-1.5 text-tremor-label text-slate-500 ring-1 ring-slate-200">
            Belum ada views pada rentang ini
          </p>
        </div>
      ) : null}
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 8, right: narrow ? 2 : 8, bottom: 0, left: narrow ? -6 : 0 }}>
          <defs>
            <linearGradient id={`earned-${gradientId}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={CHART_COLORS.earned} stopOpacity={0.22} />
              <stop offset="100%" stopColor={CHART_COLORS.earned} stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke={CHART_COLORS.grid} />
          <XAxis
            dataKey="label"
            tickLine={false}
            axisLine={false}
            tick={{ fontSize: 11, fill: CHART_COLORS.axis }}
            interval="preserveStartEnd"
            minTickGap={narrow ? 28 : 16}
          />
          <YAxis
            yAxisId="views"
            orientation="left"
            tickLine={false}
            axisLine={false}
            width={narrow ? 34 : 48}
            tick={{ fontSize: 11, fill: CHART_COLORS.axis }}
            tickFormatter={(v: number) => compactIdr.format(v)}
            allowDecimals={false}
          />
          <YAxis
            yAxisId="money"
            orientation="right"
            hide={narrow}
            tickLine={false}
            axisLine={false}
            width={64}
            tick={{ fontSize: 11, fill: CHART_COLORS.axis }}
            tickFormatter={(v: number) => `Rp${compactIdr.format(v)}`}
          />
          <Tooltip content={<PerformanceTooltip />} cursor={{ fill: "rgba(148, 163, 184, 0.08)" }} wrapperStyle={{ zIndex: 20 }} />
          <Bar yAxisId="views" dataKey="views" fill={CHART_COLORS.views} activeBar={{ fill: CHART_COLORS.viewsActive }} radius={[4, 4, 0, 0]} maxBarSize={28} />
          <Area
            yAxisId="money"
            type="monotone"
            dataKey="earned"
            stroke={CHART_COLORS.earned}
            strokeWidth={2}
            fill={`url(#earned-${gradientId})`}
            dot={false}
            activeDot={{ r: 4, strokeWidth: 2, stroke: "#fff" }}
          />
          {hasEstimate ? (
            <Line
              yAxisId="money"
              type="monotone"
              dataKey="projected"
              stroke={CHART_COLORS.estimate}
              strokeWidth={2}
              strokeDasharray="6 5"
              dot={false}
              activeDot={{ r: 4, strokeWidth: 2, stroke: "#fff" }}
              connectNulls={false}
            />
          ) : null}
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}

export function RankList({
  data,
  format = "int",
  color = "blue",
}: {
  data: { name: string; value: number; href?: string }[];
  format?: Format;
  color?: string;
}) {
  return <BarList data={data} valueFormatter={fmt(format)} color={color} showAnimation />;
}
