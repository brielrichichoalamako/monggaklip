// SSOT untuk periode bulanan (tutup buku dan analitik). Semua periode memakai zona waktu aplikasi (WIB).

import { APP_TIMEZONE } from "@/lib/constants";

/** Format kunci periode: "YYYY-MM". */
export const PERIOD_KEY_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/;

export function isPeriodKey(value: string): boolean {
  return PERIOD_KEY_PATTERN.test(value);
}

/** Validasi tanggal cutoff (1-28). Nilai null/invalid berarti akhir bulan kalender. */
export function normalizeCutoffDay(cutoffDay?: number | null): number | null {
  if (cutoffDay == null || !Number.isInteger(cutoffDay) || cutoffDay < 1 || cutoffDay > 28) return null;
  return cutoffDay;
}

/** Selisih menit zona waktu terhadap UTC pada saat `date` (WIB = 420). */
export function tzOffsetMinutes(timeZone: string = APP_TIMEZONE, date = new Date()): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(date);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value ?? 0);
  const asUtc = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second"));
  return Math.round((asUtc - date.getTime()) / 60_000);
}

const ymdFmt = new Intl.DateTimeFormat("en-CA", {
  timeZone: APP_TIMEZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

function localYmd(date: Date): { y: number; m: number; d: number } {
  const parts = ymdFmt.formatToParts(date);
  const y = Number(parts.find((p) => p.type === "year")?.value ?? 1970);
  const m = Number(parts.find((p) => p.type === "month")?.value ?? 1);
  const d = Number(parts.find((p) => p.type === "day")?.value ?? 1);
  return { y, m, d };
}

function splitKey(key: string): { y: number; m: number } {
  const [y, m] = key.split("-").map(Number);
  return { y: y ?? 1970, m: m ?? 1 };
}

function keyFrom(y: number, m: number): string {
  const d = new Date(Date.UTC(y, m - 1, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

function localMidnightUtc(y: number, m: number, d: number): Date {
  const asUtc = Date.UTC(y, m - 1, d);
  const off = tzOffsetMinutes(APP_TIMEZONE, new Date(asUtc));
  return new Date(asUtc - off * 60_000);
}

/**
 * Kunci periode untuk tanggal tertentu di zona waktu aplikasi.
 * Jika `cutoffDay` diisi (1-28, misal 20): tanggal <= 20 masuk bulan berjalan,
 * tanggal > 20 masuk periode bulan berikutnya. Jika null, mengikuti bulan kalender penuh.
 */
export function periodKeyOf(date: Date, cutoffDay: number | null = null): string {
  const { y, m, d } = localYmd(date);
  const day = normalizeCutoffDay(cutoffDay);
  if (day !== null && d > day) return keyFrom(y, m + 1);
  return keyFrom(y, m);
}

export function shiftPeriodKey(key: string, months: number): string {
  const { y, m } = splitKey(key);
  return keyFrom(y, m + months);
}

export function previousPeriodKey(key: string): string {
  return shiftPeriodKey(key, -1);
}

/**
 * Awal (inklusif) dan akhir (eksklusif) periode dalam waktu UTC.
 * - `cutoffDay = null`: [tgl 1 bulan ini 00:00 WIB, tgl 1 bulan depan 00:00 WIB)
 * - `cutoffDay = 20`: [tgl 21 bulan lalu 00:00 WIB, tgl 21 bulan ini 00:00 WIB)
 *   (sehingga cutoff inklusif berada pada tgl 20 pukul 23:59:59 WIB).
 */
export function periodRange(key: string, cutoffDay: number | null = null): { start: Date; end: Date } {
  const { y, m } = splitKey(key);
  const day = normalizeCutoffDay(cutoffDay);
  if (day === null) {
    return { start: localMidnightUtc(y, m, 1), end: localMidnightUtc(y, m + 1, 1) };
  }
  return {
    start: localMidnightUtc(y, m - 1, day + 1),
    end: localMidnightUtc(y, m, day + 1),
  };
}

/** Waktu batas akhir inklusif (23:59:59 WIB) untuk satu periode. */
export function cutoffTimestampOf(key: string, cutoffDay: number | null = null): Date {
  const { end } = periodRange(key, cutoffDay);
  return new Date(end.getTime() - 1000);
}

/**
 * Estimasi tanggal transfer kolektif untuk satu periode (pukul 09:00 WIB).
 * Jika cutoff custom (misal tgl 20) dan transfer tgl 25 (> 20), transfer di bulan yang sama.
 * Jika cutoff akhir bulan atau payoutDay <= cutoffDay (misal cutoff 25, transfer tgl 5), transfer di bulan berikutnya.
 */
export function scheduledPayoutDate(key: string, payoutDay: number, cutoffDay: number | null = null): Date {
  const clampedPayout = Math.max(1, Math.min(28, Math.floor(payoutDay || 25)));
  const day = normalizeCutoffDay(cutoffDay);
  const targetKey = day !== null && clampedPayout > day ? key : shiftPeriodKey(key, 1);
  const { y, m } = splitKey(targetKey);
  const midnight = localMidnightUtc(y, m, clampedPayout);
  return new Date(midnight.getTime() + 9 * 60 * 60 * 1000);
}

/** Cutoff periode aktif yang sedang berjalan pada saat `now`. */
export function currentCutoffInfo(cutoffDay: number | null, payoutDay: number, now = new Date()): {
  periodKey: string;
  cutoffAt: Date;
  payoutAt: Date;
} {
  const periodKey = periodKeyOf(now, cutoffDay);
  return {
    periodKey,
    cutoffAt: cutoffTimestampOf(periodKey, cutoffDay),
    payoutAt: scheduledPayoutDate(periodKey, payoutDay, cutoffDay),
  };
}

const labelFmt = new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric", timeZone: "UTC" });
const shortLabelFmt = new Intl.DateTimeFormat("id-ID", { month: "short", year: "2-digit", timeZone: "UTC" });
/** "2026-12" -> "Desember 2026". */
export function periodLabel(key: string): string {
  const { y, m } = splitKey(key);
  return labelFmt.format(new Date(Date.UTC(y, m - 1, 15)));
}

/** "2026-12" -> "Des 26". */
export function periodShortLabel(key: string): string {
  const { y, m } = splitKey(key);
  return shortLabelFmt.format(new Date(Date.UTC(y, m - 1, 15)));
}

/** Periode yang batas cutoff-nya sudah lewat (`now >= periodRange.end`) boleh ditutup. */
export function isClosablePeriod(key: string, now = new Date(), cutoffDay: number | null = null): boolean {
  if (!isPeriodKey(key)) return false;
  return now.getTime() >= periodRange(key, cutoffDay).end.getTime();
}

/** Tanggal kalender WIB sehari setelah `date`, format "YYYY-MM-DD". */
export function nextCalendarYmd(date: Date): string {
  const { y, m, d } = localYmd(date);
  const next = new Date(Date.UTC(y, m - 1, d + 1));
  return `${next.getUTCFullYear()}-${String(next.getUTCMonth() + 1).padStart(2, "0")}-${String(next.getUTCDate()).padStart(2, "0")}`;
}

const YMD_PATTERN = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

/** Tanggal WIB dalam format "YYYY-MM-DD". */
export function ymdOf(date: Date): string {
  const { y, m, d } = localYmd(date);
  return `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

/**
 * "YYYY-MM-DD" (tanggal WIB) -> pukul 09:00 WIB pada tanggal tersebut, sama dengan jadwal default.
 * Mengembalikan null jika format salah atau tanggal tidak ada (misal 31 Februari).
 */
export function payoutDateAt(ymd: string): Date | null {
  const midnight = localDayStart(ymd);
  if (!midnight) return null;
  return new Date(midnight.getTime() + 9 * 60 * 60 * 1000);
}

/** Awal hari (00:00) di zona waktu aplikasi. Null jika format salah atau tanggal tidak ada. */
export function localDayStart(ymd: string): Date | null {
  if (!YMD_PATTERN.test(ymd)) return null;
  const y = Number(ymd.slice(0, 4));
  const m = Number(ymd.slice(5, 7));
  const d = Number(ymd.slice(8, 10));
  const midnight = localMidnightUtc(y, m, d);
  const check = localYmd(midnight);
  if (check.y !== y || check.m !== m || check.d !== d) return null;
  return midnight;
}

/** Daftar `count` periode terakhir, dari yang terlama sampai bulan berjalan. */
export function recentPeriodKeys(count: number, now = new Date(), cutoffDay: number | null = null): string[] {
  const current = periodKeyOf(now, cutoffDay);
  return Array.from({ length: count }, (_, i) => shiftPeriodKey(current, i - count + 1));
}
