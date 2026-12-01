import { APP_TIMEZONE } from "@/lib/constants";

const dateFmt = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: APP_TIMEZONE });
const dateTimeFmt = new Intl.DateTimeFormat("id-ID", {
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: APP_TIMEZONE,
});
const rtf = new Intl.RelativeTimeFormat("id-ID", { numeric: "auto" });
const compactFmt = new Intl.NumberFormat("id-ID", { notation: "compact", maximumFractionDigits: 1 });

export function formatDate(d: Date | string | null | undefined): string {
  return d ? dateFmt.format(new Date(d)) : "-";
}

export function formatDateTime(d: Date | string | null | undefined): string {
  return d ? dateTimeFmt.format(new Date(d)) : "-";
}

export function formatRelative(d: Date | string | null | undefined, now = new Date()): string {
  if (!d) return "-";
  const diffSec = Math.round((new Date(d).getTime() - now.getTime()) / 1000);
  const abs = Math.abs(diffSec);
  if (abs < 60) return rtf.format(diffSec, "second");
  if (abs < 3600) return rtf.format(Math.round(diffSec / 60), "minute");
  if (abs < 86_400) return rtf.format(Math.round(diffSec / 3600), "hour");
  if (abs < 30 * 86_400) return rtf.format(Math.round(diffSec / 86_400), "day");
  return formatDate(d);
}

export function formatCompact(n: number): string {
  return compactFmt.format(Number.isFinite(n) ? n : 0);
}

/** Nilai untuk <input type="date"> dalam zona waktu aplikasi. */
export function toDateInputValue(d: Date | null | undefined): string {
  if (!d) return "";
  return new Intl.DateTimeFormat("en-CA", { timeZone: APP_TIMEZONE, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}

/** Tampilkan URL tanpa protokol dan www, dipotong agar muat di tabel. */
export function shortUrl(url: string, max = 42): string {
  const s = url.replace(/^https?:\/\/(www\.)?/, "");
  return s.length > max ? `${s.slice(0, max - 1)}…` : s;
}
