"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useAppTransition } from "@/components/ui/app-transition";
import { Select } from "@/components/ui/form";
import { PLATFORM_LABELS, PLATFORMS } from "@/lib/constants";
import { LOG_CODE_INFO, LOG_CODES } from "@/lib/scrapeLogInfo";

const RANGE_OPTIONS = [
  { value: "24h", label: "24 jam terakhir" },
  { value: "7d", label: "7 hari terakhir" },
  { value: "30d", label: "30 hari terakhir" },
];

/** Filter log lewat query string: platform, jenis hasil, dan rentang waktu. Mengosongkan halaman saat berubah. */
export function LogFilters() {
  const pathname = usePathname();
  const params = useSearchParams();
  const nav = useAppTransition();

  function set(key: string, value: string) {
    const qs = new URLSearchParams(params.toString());
    if (value) qs.set(key, value);
    else qs.delete(key);
    qs.delete("page");
    const s = qs.toString();
    nav.push(s ? `${pathname}?${s}` : pathname);
  }

  const selectClass = "h-11 w-full py-0 text-sm sm:h-9 sm:w-48";

  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
      <Select aria-label="Filter platform" className={selectClass} value={params.get("platform") ?? ""} onChange={(e) => set("platform", e.target.value)}>
        <option value="">Semua platform</option>
        {PLATFORMS.map((p) => (
          <option key={p} value={p}>
            {PLATFORM_LABELS[p]}
          </option>
        ))}
      </Select>
      <Select aria-label="Filter jenis hasil" className={selectClass} value={params.get("code") ?? ""} onChange={(e) => set("code", e.target.value)}>
        <option value="">Semua jenis hasil</option>
        {LOG_CODES.map((c) => (
          <option key={c} value={c}>
            {LOG_CODE_INFO[c].label}
          </option>
        ))}
      </Select>
      <Select aria-label="Filter rentang waktu" className={selectClass} value={params.get("range") ?? ""} onChange={(e) => set("range", e.target.value)}>
        <option value="">Semua waktu</option>
        {RANGE_OPTIONS.map((r) => (
          <option key={r.value} value={r.value}>
            {r.label}
          </option>
        ))}
      </Select>
    </div>
  );
}
