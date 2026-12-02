import type { ReactNode } from "react";
import Link from "next/link";
import { cn } from "@/lib/utils";

type Tone = "blue" | "emerald" | "amber" | "violet" | "slate" | "red";

const ICON_TONES: Record<Tone, string> = {
  blue: "bg-blue-50 text-blue-600",
  emerald: "bg-emerald-50 text-emerald-600",
  amber: "bg-amber-50 text-amber-600",
  violet: "bg-violet-50 text-violet-600",
  slate: "bg-slate-100 text-slate-600",
  red: "bg-red-50 text-red-600",
};

/** Kartu metrik gaya Tremor: label kecil, angka besar tabular, keterangan di bawah. */
export function KpiCard({
  label,
  value,
  hint,
  icon,
  tone = "blue",
  href,
  footer,
  className,
}: {
  className?: string;
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  icon?: ReactNode;
  tone?: Tone;
  href?: string;
  footer?: ReactNode;
}) {
  const body = (
    <div
      className={cn(
        "flex h-full min-w-0 flex-col rounded-2xl border border-slate-200/80 bg-white p-3.5 shadow-tremor-card sm:p-5",
        href && "transition hover:border-slate-300 hover:shadow-tremor-dropdown",
      )}
    >
      <div className="flex items-start justify-between gap-2 sm:gap-3">
        <p className="text-xs leading-snug text-slate-500 sm:text-sm">{label}</p>
        {icon ? (
          <span className={cn("flex h-7 w-7 shrink-0 items-center justify-center rounded-lg sm:h-8 sm:w-8", ICON_TONES[tone])}>
            {icon}
          </span>
        ) : null}
      </div>
      <p className="tabular mt-2 break-words text-[15px] font-semibold tracking-tight text-slate-900 xs:text-lg sm:mt-3 sm:text-2xl">{value}</p>
      {hint ? <p className="mt-1 text-[11px] leading-relaxed text-slate-500 sm:mt-1.5 sm:text-xs">{hint}</p> : null}
      {footer ? <div className="mt-4">{footer}</div> : null}
    </div>
  );
  return href ? (
    <Link href={href} className={cn("block min-w-0 rounded-tremor-default focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500", className)}>
      {body}
    </Link>
  ) : (
    <div className={cn("min-w-0", className)}>{body}</div>
  );
}
