"use client";

import { useEffect, useState, type FormEvent } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { Calendar, ChevronDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { useAppTransition } from "@/components/ui/app-transition";
import { PERFORMANCE_RANGE_LABELS, PERFORMANCE_RANGES, type PerformanceRange } from "@/lib/constants";
import { cn } from "@/lib/utils";

/** Tombol pemicu rentang tanggal. Membuka bottom-sheet di HP atau modal ringkas di desktop. */
export function DateRangeForm({
  from,
  to,
  label,
  isCustom = false,
  className,
}: {
  from: string;
  to: string;
  label?: string;
  isCustom?: boolean;
  className?: string;
}) {
  const pathname = usePathname();
  const params = useSearchParams();
  const nav = useAppTransition();
  const [open, setOpen] = useState(false);
  const [start, setStart] = useState(from);
  const [end, setEnd] = useState(to);

  useEffect(() => {
    setStart(from);
    setEnd(to);
  }, [from, to]);

  function navigateWith(mutate: (qs: URLSearchParams) => void) {
    const qs = new URLSearchParams(params.toString());
    mutate(qs);
    for (const key of ["page", "detail", "bulan"]) qs.delete(key);
    const s = qs.toString();
    const href = s ? `${pathname}?${s}` : pathname;
    const current = params.toString() ? `${pathname}?${params.toString()}` : pathname;
    setOpen(false);
    if (href !== current) nav.push(href);
  }

  function apply(e: FormEvent) {
    e.preventDefault();
    if (!start || !end) return;
    navigateWith((qs) => {
      qs.set("from", start);
      qs.set("to", end);
      qs.delete("range");
    });
  }

  function applyPreset(preset: PerformanceRange) {
    navigateWith((qs) => {
      if (preset === "30d") qs.delete("range");
      else qs.set("range", preset);
      qs.delete("from");
      qs.delete("to");
    });
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`Ubah rentang tanggal, saat ini ${label ?? `${from} sampai ${to}`}`}
        className={cn(
          "inline-flex h-10 min-w-0 items-center justify-between gap-2 rounded-xl border px-3 text-left text-xs font-medium shadow-tremor-input transition-colors sm:h-9 sm:justify-start sm:text-sm",
          isCustom
            ? "border-slate-900 bg-slate-900 text-white hover:bg-slate-800"
            : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50",
          className,
        )}
      >
        <span className="flex min-w-0 items-center gap-2">
          <Calendar className={cn("h-4 w-4 shrink-0", isCustom ? "text-slate-300" : "text-slate-400")} aria-hidden />
          <span className="truncate tabular">{label ?? `${from} – ${to}`}</span>
        </span>
        <span className="flex shrink-0 items-center gap-1.5">
          {isCustom ? (
            <span className="rounded-full bg-white/15 px-1.5 py-0.5 text-[10px] font-medium leading-none text-white">Kustom</span>
          ) : null}
          <ChevronDown className={cn("h-3.5 w-3.5 shrink-0", isCustom ? "text-slate-300" : "text-slate-400")} aria-hidden />
        </span>
      </button>

      <Dialog
        open={open}
        onOpenChange={setOpen}
        size="sm"
        title="Pilih rentang tanggal"
        description="Pilih rentang cepat atau tentukan tanggal mulai dan akhir (maksimal 24 bulan)."
        footer={
          <>
            <Button type="button" variant="outline" onClick={() => setOpen(false)} className="w-full sm:w-auto">
              Batal
            </Button>
            <Button type="submit" form="analytics-date-range-form" pending={nav.pending} className="w-full sm:w-auto">
              Terapkan tanggal
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div>
            <p className="mb-2 text-tremor-label font-medium text-slate-500">Pintasan rentang</p>
            <div className="grid grid-cols-3 gap-2">
              {PERFORMANCE_RANGES.map((range) => (
                <button
                  key={range}
                  type="button"
                  onClick={() => applyPreset(range)}
                  className="inline-flex h-10 items-center justify-center rounded-xl border border-slate-200 bg-slate-50/70 px-2.5 text-xs font-medium text-slate-700 transition-colors hover:border-slate-300 hover:bg-slate-100 sm:h-9"
                >
                  {PERFORMANCE_RANGE_LABELS[range]}
                </button>
              ))}
            </div>
          </div>

          <form id="analytics-date-range-form" onSubmit={apply} className="grid grid-cols-1 gap-3 border-t border-slate-100 pt-4 sm:grid-cols-2">
            <label className="block text-tremor-label font-medium text-slate-600">
              Dari tanggal
              <Input
                type="date"
                required
                value={start}
                onChange={(e) => setStart(e.target.value)}
                className="mt-1.5"
              />
            </label>
            <label className="block text-tremor-label font-medium text-slate-600">
              Sampai tanggal
              <Input
                type="date"
                required
                value={end}
                onChange={(e) => setEnd(e.target.value)}
                className="mt-1.5"
              />
            </label>
          </form>
        </div>
      </Dialog>
    </>
  );
}
