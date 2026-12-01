"use client";

import { useEffect, useState } from "react";
import { AreaChart, BarList, DonutChart, Legend } from "@tremor/react";
import { formatIDR, formatInt } from "@/lib/finance";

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
