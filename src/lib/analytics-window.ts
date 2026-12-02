// Satu parser rentang analitik untuk semua bagian admin dan halaman performa clipper.

import type { PerformanceRange } from "@/lib/constants";
import { localDayStart, periodRange, periodShortLabel, recentPeriodKeys, ymdOf } from "@/lib/period";
import { firstParam, type SearchParams } from "@/lib/pagination";

export type AnalyticsPreset = PerformanceRange | "custom";

export type AnalyticsBucket = { key: string; label: string };

export type AnalyticsWindow = {
  since: Date;
  /** Eksklusif: awal hari setelah tanggal akhir. */
  until: Date;
  from: string;
  to: string;
  granularity: "day" | "month";
  preset: AnalyticsPreset;
  clipped: boolean;
  invalid: boolean;
  label: string;
  buckets: AnalyticsBucket[];
};

const MAX_MONTHS = 24;
const DAY_GRANULARITY_MAX = 92;

const dayFmt = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", timeZone: "UTC" });
const dayYearFmt = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

function utcDate(ymd: string): Date {
  const [y, m, d] = ymd.split("-").map(Number);
  return new Date(Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1));
}

function addCalendarDays(ymd: string, days: number): string {
  const [y, m, d] = ymd.split("-").map(Number);
  const next = new Date(Date.UTC(y ?? 1970, (m ?? 1) - 1, (d ?? 1) + days));
  const yy = next.getUTCFullYear();
  const mm = String(next.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(next.getUTCDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

function addMonthsYmd(ymd: string, delta: number): string {
  const [y, m, d] = ymd.split("-").map(Number);
  const index = (m ?? 1) - 1 + delta;
  const ty = (y ?? 1970) + Math.floor(index / 12);
  const tm = ((index % 12) + 12) % 12;
  const last = new Date(Date.UTC(ty, tm + 1, 0)).getUTCDate();
  const td = Math.min(d ?? 1, last);
  return `${ty}-${String(tm + 1).padStart(2, "0")}-${String(td).padStart(2, "0")}`;
}

function daysInclusive(from: string, to: string): number {
  const start = localDayStart(from);
  const end = localDayStart(to);
  if (!start || !end) return 1;
  return Math.round((end.getTime() - start.getTime()) / 86_400_000) + 1;
}

function rangeLabel(from: string, to: string): string {
  if (from === to) return dayYearFmt.format(utcDate(from));
  const sameYear = from.slice(0, 4) === to.slice(0, 4);
  const start = sameYear ? dayFmt.format(utcDate(from)) : dayYearFmt.format(utcDate(from));
  return `${start} – ${dayYearFmt.format(utcDate(to))}`;
}

function dayBuckets(from: string, to: string): AnalyticsBucket[] {
  const buckets: AnalyticsBucket[] = [];
  let cursor = from;
  while (cursor <= to && buckets.length <= MAX_MONTHS * 31) {
    buckets.push({ key: cursor, label: dayFmt.format(utcDate(cursor)) });
    if (cursor === to) break;
    cursor = addCalendarDays(cursor, 1);
  }
  return buckets;
}

function monthBuckets(from: string, to: string): AnalyticsBucket[] {
  let y = Number(from.slice(0, 4));
  let m = Number(from.slice(5, 7));
  const endY = Number(to.slice(0, 4));
  const endM = Number(to.slice(5, 7));
  const buckets: AnalyticsBucket[] = [];
  while ((y < endY || (y === endY && m <= endM)) && buckets.length <= MAX_MONTHS + 1) {
    const key = `${y}-${String(m).padStart(2, "0")}`;
    buckets.push({ key, label: periodShortLabel(key) });
    m += 1;
    if (m > 12) {
      m = 1;
      y += 1;
    }
  }
  return buckets;
}

function span(from: string, to: string, preset: AnalyticsPreset, clipped: boolean, invalid: boolean): AnalyticsWindow {
  const since = localDayStart(from)!;
  const until = localDayStart(addCalendarDays(to, 1))!;
  const granularity = daysInclusive(from, to) <= DAY_GRANULARITY_MAX ? "day" : "month";
  return {
    since,
    until,
    from,
    to,
    granularity,
    preset,
    clipped,
    invalid,
    label: rangeLabel(from, to),
    buckets: granularity === "day" ? dayBuckets(from, to) : monthBuckets(from, to),
  };
}

function presetWindow(preset: PerformanceRange, now: Date, invalid: boolean): AnalyticsWindow {
  if (preset === "12m") {
    const keys = recentPeriodKeys(12, now);
    const since = periodRange(keys[0] ?? "1970-01").start;
    const today = ymdOf(now);
    const from = ymdOf(since);
    return {
      since,
      until: localDayStart(addCalendarDays(today, 1))!,
      from,
      to: today,
      granularity: "month",
      preset,
      clipped: false,
      invalid,
      label: rangeLabel(from, today),
      buckets: keys.map((key) => ({ key, label: periodShortLabel(key) })),
    };
  }
  const today = ymdOf(now);
  const days = preset === "90d" ? 90 : 30;
  return span(addCalendarDays(today, -(days - 1)), today, preset === "90d" ? "90d" : "30d", false, invalid);
}

/** Menafsir `range`, `from`, dan `to`. Tanggal menang atas preset. Tanggal rusak kembali ke 30 hari. */
export function resolveAnalyticsWindow(
  input: { range?: string; from?: string; to?: string },
  now = new Date(),
): AnalyticsWindow {
  const fromRaw = input.from?.trim();
  const toRaw = input.to?.trim();
  if (fromRaw || toRaw) {
    const fromDate = fromRaw ? localDayStart(fromRaw) : null;
    const toDate = toRaw ? localDayStart(toRaw) : null;
    if (!fromRaw || !toRaw || !fromDate || !toDate) return presetWindow("30d", now, true);
    let from = fromRaw;
    let to = toRaw;
    if (from > to) {
      const swap = from;
      from = to;
      to = swap;
    }
    const minFrom = addMonthsYmd(to, -MAX_MONTHS);
    const clipped = from < minFrom;
    if (clipped) from = minFrom;
    return span(from, to, "custom", clipped, false);
  }
  if (input.range === "90d" || input.range === "12m") return presetWindow(input.range, now, false);
  return presetWindow("30d", now, false);
}

export function windowFromParams(params: SearchParams, now = new Date()): AnalyticsWindow {
  return resolveAnalyticsWindow(
    { range: firstParam(params, "range"), from: firstParam(params, "from"), to: firstParam(params, "to") },
    now,
  );
}
