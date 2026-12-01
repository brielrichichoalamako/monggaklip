"use client";

import { useSearchParams, usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { Search, X } from "lucide-react";
import { useAppTransition } from "@/components/ui/app-transition";
import { Skeleton } from "@/components/ui/skeleton";

/** Kotak cari yang menulis ke query `q` (menjaga filter lain, reset halaman). */
export function SearchBox({ placeholder = "Cari..." }: { placeholder?: string }) {
  const pathname = usePathname();
  const params = useSearchParams();
  const nav = useAppTransition();
  const [value, setValue] = useState(params.get("q") ?? "");
  const [searching, setSearching] = useState(false);
  const pending = searching && nav.pending;

  useEffect(() => {
    if (!nav.pending) setSearching(false);
  }, [nav.pending]);

  function apply(next: string) {
    const qs = new URLSearchParams(params.toString());
    if (next.trim()) qs.set("q", next.trim());
    else qs.delete("q");
    qs.delete("page");
    const s = qs.toString();
    const href = s ? `${pathname}?${s}` : pathname;
    const current = params.toString() ? `${pathname}?${params.toString()}` : pathname;
    if (href === current) return;
    setSearching(true);
    nav.push(href);
  }

  return (
    <form
      role="search"
      className="relative w-full sm:w-72"
      onSubmit={(e) => {
        e.preventDefault();
        apply(value);
      }}
    >
      {pending ? (
        <Skeleton className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 rounded-full" />
      ) : (
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" aria-hidden />
      )}
      <input
        type="search"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className="h-11 w-full rounded-tremor-default sm:h-9 border border-slate-200 bg-white pl-9 pr-8 text-sm shadow-tremor-input placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/30 [&::-webkit-search-cancel-button]:hidden"
      />
      {value ? (
        <button
          type="button"
          onClick={() => {
            setValue("");
            apply("");
          }}
          className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-slate-600"
          aria-label="Hapus pencarian"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      ) : null}
      {pending ? <span className="sr-only">Mencari</span> : null}
    </form>
  );
}
