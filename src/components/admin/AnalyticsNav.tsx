"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { PendingLink } from "@/components/ui/pending-link";
import { cn } from "@/lib/utils";

const SECTIONS: { href: string; label: string; exact?: boolean }[] = [
  { href: "/admin/analytics", label: "Uang", exact: true },
  { href: "/admin/analytics/clipper", label: "Clipper" },
  { href: "/admin/analytics/kampanye", label: "Kampanye" },
  { href: "/admin/analytics/performa", label: "Performa" },
];

/** Bilah bagian analitik. Tanggal yang sedang dipakai ikut terbawa, filter daftar tidak. */
export function AnalyticsNav() {
  const pathname = usePathname();
  const params = useSearchParams();
  const keep = new URLSearchParams();
  for (const key of ["from", "to", "range"]) {
    const value = params.get(key);
    if (value) keep.set(key, value);
  }
  const qs = keep.toString();

  return (
    <nav
      className="mb-4 grid grid-cols-4 items-center gap-1 rounded-2xl border border-slate-200/80 bg-white p-1 shadow-tremor-card sm:mb-6 sm:inline-flex"
      aria-label="Bagian analitik"
    >
      {SECTIONS.map((item) => {
        const active = item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`);
        const href = qs ? `${item.href}?${qs}` : item.href;
        return (
          <PendingLink
            key={item.href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "inline-flex min-h-[38px] items-center justify-center whitespace-nowrap rounded-xl px-2 py-1.5 text-xs font-medium transition-all sm:min-h-[34px] sm:px-4 sm:text-sm",
              active ? "bg-slate-900 text-white shadow-sm" : "text-slate-600 hover:bg-slate-50 hover:text-slate-900",
            )}
          >
            {item.label}
          </PendingLink>
        );
      })}
    </nav>
  );
}
