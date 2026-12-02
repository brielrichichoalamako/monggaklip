import { ChevronLeft, ChevronRight } from "lucide-react";
import { PendingLink } from "@/components/ui/pending-link";
import { cn } from "@/lib/utils";
import { formatInt } from "@/lib/finance";
import type { SearchParams } from "@/lib/pagination";

/** Bangun URL dengan query lama + perubahan. Nilai undefined menghapus key. */
export function buildHref(basePath: string, params: SearchParams, patch: Record<string, string | undefined>) {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    const val = Array.isArray(v) ? v[0] : v;
    if (val !== undefined && val !== "") qs.set(k, val);
  }
  for (const [k, v] of Object.entries(patch)) {
    if (v === undefined || v === "") qs.delete(k);
    else qs.set(k, v);
  }
  const s = qs.toString();
  return s ? `${basePath}?${s}` : basePath;
}

export function FilterTabs({
  basePath,
  params,
  param = "status",
  value,
  options,
  ariaLabel = "Filter",
  resets = [],
}: {
  basePath: string;
  params: SearchParams;
  param?: string;
  value: string | undefined;
  options: { value: string | undefined; label: string; count?: number }[];
  ariaLabel?: string;
  /** Query lain yang ikut dikosongkan, selain halaman. */
  resets?: string[];
}) {
  const patch: Record<string, string | undefined> = { [param]: undefined, page: undefined };
  for (const key of resets) patch[key] = undefined;
  return (
    <nav className="scroll-row -mx-4 gap-1 px-4 pb-2.5 pt-1.5 sm:mx-0 sm:px-0" aria-label={ariaLabel}>
      {options.map((o) => {
        const active = (o.value ?? "") === (value ?? "");
        return (
          <PendingLink
            key={o.value ?? "all"}
            href={buildHref(basePath, params, { ...patch, [param]: o.value })}
            aria-current={active ? "page" : undefined}
            className={cn(
              "inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-2 text-sm font-medium transition-colors sm:px-3 sm:py-1.5",
              active ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100 hover:text-slate-900",
            )}
          >
            {o.label}
            {o.count !== undefined ? (
              <span
                className={cn(
                  "tabular rounded-full px-1.5 py-0.5 text-[11px] leading-none",
                  active ? "bg-white/15 text-white" : "bg-slate-100 text-slate-500",
                )}
              >
                {formatInt(o.count)}
              </span>
            ) : null}
          </PendingLink>
        );
      })}
    </nav>
  );
}

export function Pagination({
  basePath,
  params,
  page,
  pageCount,
  total,
  param = "page",
}: {
  basePath: string;
  params: SearchParams;
  page: number;
  pageCount: number;
  total: number;
  /** Nama query. Pakai nama lain kalau satu halaman punya dua daftar. */
  param?: string;
}) {
  if (total === 0) return null;
  const prev = page > 1 ? buildHref(basePath, params, { [param]: String(page - 1) }) : null;
  const next = page < pageCount ? buildHref(basePath, params, { [param]: String(page + 1) }) : null;
  const btn = "inline-flex h-10 items-center gap-1 rounded-tremor-small border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 shadow-tremor-input sm:h-8 sm:px-2.5";
  return (
    <div className="flex items-center justify-between gap-3 border-t border-slate-100 px-4 py-3 text-tremor-label text-slate-500">
      <span className="tabular">
        <span className="sm:hidden">
          {page}/{pageCount} · {formatInt(total)}
        </span>
        <span className="hidden sm:inline">
          Halaman {page} dari {pageCount} · {formatInt(total)} data
        </span>
      </span>
      <div className="flex gap-2">
        {prev ? (
          <PendingLink href={prev} className={cn(btn, "hover:bg-slate-50")}>
            <ChevronLeft className="h-3.5 w-3.5" aria-hidden /> Sebelumnya
          </PendingLink>
        ) : (
          <span className={cn(btn, "opacity-40")} aria-disabled>
            <ChevronLeft className="h-3.5 w-3.5" aria-hidden /> Sebelumnya
          </span>
        )}
        {next ? (
          <PendingLink href={next} className={cn(btn, "hover:bg-slate-50")}>
            Berikutnya <ChevronRight className="h-3.5 w-3.5" aria-hidden />
          </PendingLink>
        ) : (
          <span className={cn(btn, "opacity-40")} aria-disabled>
            Berikutnya <ChevronRight className="h-3.5 w-3.5" aria-hidden />
          </span>
        )}
      </div>
    </div>
  );
}
