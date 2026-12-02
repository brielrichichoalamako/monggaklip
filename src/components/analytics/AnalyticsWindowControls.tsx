import { AlertCircle } from "lucide-react";
import { DateRangeForm } from "@/components/analytics/DateRangeForm";
import { PendingLink } from "@/components/ui/pending-link";
import { buildHref } from "@/components/ui/query-links";
import type { AnalyticsWindow } from "@/lib/analytics-window";
import { PERFORMANCE_RANGE_LABELS, PERFORMANCE_RANGES } from "@/lib/constants";
import type { SearchParams } from "@/lib/pagination";
import { cn } from "@/lib/utils";

export type WindowBarPreset = {
  key: string;
  label: string;
  href: string;
  active: boolean;
};

export type WindowBarData = {
  presets: WindowBarPreset[];
  from: string;
  to: string;
  label: string;
  isCustom: boolean;
  notice?: string;
};

/** Bentuk serializable dari AnalyticsWindow agar aman dikirim dari Server ke Client Component. */
export function buildWindowBarData(basePath: string, params: SearchParams, window: AnalyticsWindow): WindowBarData {
  return {
    presets: PERFORMANCE_RANGES.map((range) => ({
      key: range,
      label: PERFORMANCE_RANGE_LABELS[range],
      href: buildHref(basePath, params, {
        range: range === "30d" ? undefined : range,
        from: undefined,
        to: undefined,
        page: undefined,
        detail: undefined,
        bulan: undefined,
      }),
      active: window.preset === range,
    })),
    from: window.from,
    to: window.to,
    label: window.label,
    isCustom: window.preset === "custom",
    notice: window.invalid
      ? "Tanggal tidak valid, menampilkan 30 hari terakhir."
      : window.clipped
        ? "Rentang dipotong menjadi maksimal 24 bulan."
        : undefined,
  };
}

/** Preset segmented + tombol rentang tanggal ringkas. Dipakai di halaman yang hanya butuh pemilih periode. */
export function AnalyticsWindowControls({
  basePath,
  params,
  window,
}: {
  basePath: string;
  params: SearchParams;
  window: AnalyticsWindow;
}) {
  const data = buildWindowBarData(basePath, params, window);
  return (
    <div className="space-y-2.5">
      <div className="flex flex-col gap-2.5 md:flex-row md:items-center md:justify-between">
        <nav
          className="grid grid-cols-3 items-center gap-1 rounded-xl bg-slate-100/90 p-1 md:inline-flex"
          aria-label="Rentang waktu"
        >
          {data.presets.map((preset) => (
            <PendingLink
              key={preset.key}
              href={preset.href}
              aria-current={preset.active ? "page" : undefined}
              className={cn(
                "inline-flex min-h-[36px] items-center justify-center whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition-all sm:text-sm md:min-h-[30px] md:px-3.5",
                preset.active
                  ? "bg-white text-slate-900 shadow-sm ring-1 ring-slate-200/80"
                  : "text-slate-600 hover:text-slate-900",
              )}
            >
              {preset.label}
            </PendingLink>
          ))}
        </nav>

        <DateRangeForm
          from={data.from}
          to={data.to}
          label={data.label}
          isCustom={data.isCustom}
          className="w-full md:w-auto"
        />
      </div>

      {data.notice ? (
        <div className="flex items-start gap-2 rounded-xl border border-amber-200/80 bg-amber-50/70 px-3 py-2 text-tremor-label text-amber-800">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" aria-hidden />
          <p>{data.notice}</p>
        </div>
      ) : null}
    </div>
  );
}
