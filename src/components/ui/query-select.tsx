"use client";

import { useId } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { useAppTransition } from "@/components/ui/app-transition";
import { Select } from "@/components/ui/form";
import { cn } from "@/lib/utils";

export type QueryOption = { value: string; label: string };

/**
 * Dropdown filter berbasis URL (pasangan FilterTabs untuk pilihan yang panjang).
 * `resets` menghapus parameter lain saat nilai berubah, misalnya ganti kampanye mengosongkan pilihan video.
 */
export function QuerySelect({
  param,
  label,
  value,
  options,
  allLabel,
  resets = [],
  className,
  selectClassName,
  disabled,
  hideLabel = false,
}: {
  param: string;
  label: string;
  value: string | undefined;
  options: QueryOption[];
  allLabel?: string;
  resets?: string[];
  className?: string;
  selectClassName?: string;
  disabled?: boolean;
  hideLabel?: boolean;
}) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const nav = useAppTransition();
  const uid = useId();
  const id = `filter-${param}-${uid}`;

  function onChange(next: string) {
    const qs = new URLSearchParams(searchParams.toString());
    if (next) qs.set(param, next);
    else qs.delete(param);
    for (const key of [...resets, "page"]) qs.delete(key);
    const s = qs.toString();
    nav.push(s ? `${pathname}?${s}` : pathname);
  }

  return (
    <div className={cn("min-w-0", className)}>
      {hideLabel ? (
        <label htmlFor={id} className="sr-only">
          {label}
        </label>
      ) : (
        <label htmlFor={id} className="mb-1 block text-tremor-label font-medium text-slate-500">
          {label}
        </label>
      )}
      <Select
        id={id}
        value={value ?? ""}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled || nav.pending}
        className={cn("truncate", selectClassName)}
      >
        {allLabel !== undefined ? <option value="">{allLabel}</option> : null}
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </Select>
    </div>
  );
}
