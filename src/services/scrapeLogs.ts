import "server-only";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { paginate } from "@/lib/pagination";
import type { Platform } from "@/lib/constants";
import { formatDateTime, formatRelative, shortUrl } from "@/lib/format";
import { parseLogMessage } from "@/lib/scrapeLogInfo";
import type { LogRowData } from "@/components/admin/ScrapeLogList";

export const LOG_RANGES = ["24h", "7d", "30d"] as const;
export type LogRange = (typeof LOG_RANGES)[number];

export type LogFilters = {
  result?: "ok" | "fail";
  platform?: Platform;
  code?: string;
  range?: LogRange;
  q?: string;
};

const RANGE_MS: Record<LogRange, number> = {
  "24h": 24 * 60 * 60 * 1000,
  "7d": 7 * 24 * 60 * 60 * 1000,
  "30d": 30 * 24 * 60 * 60 * 1000,
};

async function buildWhere(filters: LogFilters, withResult: boolean): Promise<Prisma.ScrapeLogWhereInput> {
  const where: Prisma.ScrapeLogWhereInput = {};
  if (withResult && filters.result) where.success = filters.result === "ok";
  if (filters.platform) where.platform = filters.platform;
  if (filters.code) where.errorMessage = { startsWith: `${filters.code}:` };
  if (filters.range) where.createdAt = { gte: new Date(Date.now() - RANGE_MS[filters.range]) };

  if (filters.q) {
    const matches = await prisma.clipSubmission.findMany({
      where: {
        OR: [
          { videoUrl: { contains: filters.q } },
          { clipper: { name: { contains: filters.q } } },
          { clipper: { email: { contains: filters.q } } },
          { socialAccount: { username: { contains: filters.q } } },
        ],
      },
      select: { id: true },
      take: 200,
    });
    where.OR = [{ errorMessage: { contains: filters.q } }, { targetId: { in: matches.map((m) => m.id) } }];
  }
  return where;
}

type LogRecord = Awaited<ReturnType<typeof prisma.scrapeLog.findMany>>[number];

/** Gabungkan log dengan video yang di-scrape, dan format waktu di server agar tidak beda dengan browser. */
async function withTargets(logs: LogRecord[]): Promise<LogRowData[]> {
  const submissions = await prisma.clipSubmission.findMany({
    where: { id: { in: Array.from(new Set(logs.map((l) => l.targetId))) } },
    select: {
      id: true,
      videoUrl: true,
      videoPlatformId: true,
      status: true,
      currentViews: true,
      campaign: { select: { id: true, title: true } },
      clipper: { select: { name: true } },
      socialAccount: { select: { username: true } },
    },
  });
  const byId = new Map(submissions.map((s) => [s.id, s]));
  const now = new Date();

  return logs.map((l) => {
    const parsed = parseLogMessage(l.errorMessage);
    const s = byId.get(l.targetId);
    return {
      id: l.id,
      platform: l.platform,
      success: l.success,
      code: parsed.code,
      detail: parsed.detail,
      message: l.errorMessage,
      quotaCost: l.quotaCost,
      relative: formatRelative(l.createdAt, now),
      absolute: formatDateTime(l.createdAt),
      target: s
        ? {
            videoUrl: s.videoUrl,
            videoLabel: shortUrl(s.videoUrl, 34),
            videoPlatformId: s.videoPlatformId,
            submissionStatus: s.status,
            currentViews: s.currentViews,
            clipperName: s.clipper.name,
            username: s.socialAccount.username,
            campaignId: s.campaign.id,
            campaignTitle: s.campaign.title,
          }
        : null,
    };
  });
}

export async function listScrapeLogs(filters: LogFilters, page: number) {
  const where = await buildWhere(filters, true);
  const total = await prisma.scrapeLog.count({ where });
  const pg = paginate(page, total);
  const logs = await prisma.scrapeLog.findMany({ where, orderBy: { createdAt: "desc" }, skip: pg.skip, take: pg.take });
  return { items: await withTargets(logs), total, page: pg.page, pageCount: pg.pageCount };
}

/** Jumlah berhasil dan gagal dengan filter lain tetap berlaku, untuk label tab. */
export async function countScrapeLogsByResult(filters: LogFilters): Promise<{ ok: number; fail: number }> {
  const where = await buildWhere(filters, false);
  const rows = await prisma.scrapeLog.groupBy({ by: ["success"], where, _count: { _all: true } });
  const count = (success: boolean) => rows.find((r) => r.success === success)?._count._all ?? 0;
  return { ok: count(true), fail: count(false) };
}

export async function recentScrapeLogs(limit = 10): Promise<LogRowData[]> {
  const logs = await prisma.scrapeLog.findMany({ orderBy: { createdAt: "desc" }, take: limit });
  return withTargets(logs);
}
