import { cn } from "@/lib/utils";

/** Progress bar tipis gaya Tremor. `value` 0..1. Warna berubah saat mendekati batas. */
export function Progress({ value, className, tone }: { value: number; className?: string; tone?: "auto" | "blue" }) {
  const pct = Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0)) * 100;
  const color =
    tone === "blue" ? "bg-blue-500" : pct >= 95 ? "bg-red-500" : pct >= 80 ? "bg-amber-500" : "bg-blue-500";
  return (
    <div
      className={cn("h-2 w-full overflow-hidden rounded-full bg-slate-100", className)}
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(pct)}
    >
      <div className={cn("h-full rounded-full transition-all", color)} style={{ width: `${pct}%` }} />
    </div>
  );
}
