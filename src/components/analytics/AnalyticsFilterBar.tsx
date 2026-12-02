"use client";

import { useState, type ReactNode } from "react";
import { AlertCircle, RotateCcw, SlidersHorizontal, X } from "lucide-react";
import { DateRangeForm } from "@/components/analytics/DateRangeForm";
import type { WindowBarData } from "@/components/analytics/AnalyticsWindowControls";
import { useAppTransition } from "@/components/ui/app-transition";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { PendingLink } from "@/components/ui/pending-link";
import { cn } from "@/lib/utils";

export type ActiveFilterChip = {
  key: string;
  label: string;
  value: string;
  removeHref: string;
};

function MobileFilterTrigger({
  activeCount,
  onClick,
  label = "Filter",
  className,
}: {
  activeCount: number;
  onClick: () => void;
  label?: string;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl border px-3 text-xs font-medium shadow-tremor-input transition-colors sm:text-sm",
        activeCount > 0
          ? "border-slate-900 bg-slate-900 text-white hover:bg-slate-800"
          : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50",
        className,
      )}
    >
      <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" aria-hidden />
      <span>{label}</span>
      {activeCount > 0 ? (
        <span className="tabular inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-white/20 px-1 text-[10px] font-semibold leading-none text-white">
          {activeCount}
        </span>
      ) : null}
    </button>
  );
}

export function ActiveFilterChips({
  chips,
  resetHref,
  className,
}: {
  chips: ActiveFilterChip[];
  resetHref?: string;
  className?: string;
}) {
  if (chips.length === 0) return null;
  return (
    <div className={cn("flex flex-wrap items-center gap-1.5", className)}>
      {chips.map((chip) => (
        <PendingLink
          key={chip.key}
          href={chip.removeHref}
          aria-label={`Hapus filter ${chip.label}: ${chip.value}`}
          className="inline-flex max-w-full items-center gap-1 rounded-full border border-slate-200 bg-slate-50 py-1 pl-2.5 pr-1.5 text-tremor-label text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-100"
        >
          <span className="shrink-0 text-slate-500">{chip.label}:</span>
          <span className="truncate font-medium text-slate-900">{chip.value}</span>
          <span className="ml-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-slate-400">
            <X className="h-3 w-3" aria-hidden />
          </span>
        </PendingLink>
      ))}
      {resetHref && chips.length > 1 ? (
        <PendingLink
          href={resetHref}
          className="inline-flex items-center gap-1 rounded-full px-2 py-1 text-tremor-label font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-900"
        >
          <RotateCcw className="h-3 w-3" aria-hidden /> Reset
        </PendingLink>
      ) : null}
    </div>
  );
}

/**
 * Toolbar analitik mobile-first:
 * - Baris 1: segmented preset (30 hari | 90 hari | 12 bulan) + tombol pemilih tanggal.
 * - Di HP (< md): bila ada kotak cari, kotak cari tampil sebaris dengan tombol Filter; bila tidak ada kotak cari,
 *   tombol Filter duduk tepat di samping tombol tanggal. Filter aktif tampil sebagai chip ringkas.
 * - Di desktop (>= md): semua filter sekunder tersusun rapi di bawah garis pemisah.
 */
export function AnalyticsFilterBar({
  windowBar,
  sheetTitle = "Filter",
  sheetDescription,
  triggerLabel = "Filter",
  activeCount,
  chips = [],
  resetHref,
  search,
  desktopControls,
  sheetControls,
}: {
  windowBar: WindowBarData;
  sheetTitle?: string;
  sheetDescription?: string;
  triggerLabel?: string;
  activeCount: number;
  chips?: ActiveFilterChip[];
  resetHref?: string;
  search?: ReactNode;
  desktopControls: ReactNode;
  sheetControls: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const nav = useAppTransition();

  const trigger = (
    <MobileFilterTrigger
      activeCount={activeCount}
      onClick={() => setOpen(true)}
      label={triggerLabel}
      className={search ? "h-11 sm:h-9" : "h-10 sm:h-9"}
    />
  );

  return (
    <>
      <div className="space-y-3">
        <div className="space-y-2.5">
          <div className="flex flex-col gap-2.5 md:flex-row md:items-center md:justify-between">
            <nav
              className="grid grid-cols-3 items-center gap-1 rounded-xl bg-slate-100/90 p-1 md:inline-flex"
              aria-label="Rentang waktu"
            >
              {windowBar.presets.map((preset) => (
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

            <div className="flex items-center gap-2">
              <DateRangeForm
                from={windowBar.from}
                to={windowBar.to}
                label={windowBar.label}
                isCustom={windowBar.isCustom}
                className="min-w-0 flex-1 md:flex-initial"
              />
              {!search ? <div className="shrink-0 md:hidden">{trigger}</div> : null}
            </div>
          </div>

          {windowBar.notice ? (
            <div className="flex items-start gap-2 rounded-xl border border-amber-200/80 bg-amber-50/70 px-3 py-2 text-tremor-label text-amber-800">
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" aria-hidden />
              <p>{windowBar.notice}</p>
            </div>
          ) : null}
        </div>

        {search ? (
          <div className="flex items-center gap-2 border-t border-slate-100 pt-3 md:hidden">
            <div className="min-w-0 flex-1">{search}</div>
            {trigger}
          </div>
        ) : null}

        <ActiveFilterChips chips={chips} resetHref={resetHref} className="md:hidden" />

        <div className="hidden border-t border-slate-100 pt-3.5 md:block">
          {desktopControls}
        </div>
      </div>

      <Dialog
        open={open}
        onOpenChange={setOpen}
        size="sm"
        title={sheetTitle}
        description={sheetDescription}
        footer={
          <>
            {resetHref && activeCount > 0 ? (
              <Button
                type="button"
                variant="outline"
                disabled={nav.pending}
                onClick={() => {
                  setOpen(false);
                  nav.push(resetHref);
                }}
                className="w-full sm:w-auto"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden /> Reset filter
              </Button>
            ) : null}
            <Button type="button" onClick={() => setOpen(false)} className="w-full sm:w-auto">
              Selesai
            </Button>
          </>
        }
      >
        <div className="space-y-4">{sheetControls}</div>
      </Dialog>
    </>
  );
}
