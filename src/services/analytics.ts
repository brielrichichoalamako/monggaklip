import "server-only";
import { prisma } from "@/lib/prisma";
import { APP_TIMEZONE, PLATFORMS, type Platform } from "@/lib/constants";
import { localDateKey } from "@/lib/scrapePolicy";

const DAY_MS = 24 * 60 * 60 * 1000;
const PAID_STATUSES = ["APPROVED", "CUTOFF_REACHED"];

/** Selisih menit zona waktu aplikasi terhadap UTC (WIB = 420). Dipakai untuk bucket harian di SQL. */
function tzOffsetMinutes(timeZone: string, date = new Date()): number {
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

const dayLabel = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", timeZone: APP_TIMEZONE });

export type DailyPoint = { date: string; label: string; Pendapatan: number; Views: number };

type DailyRow = { d: string; e: unknown; v: unknown };

/** Pendapatan dan views terbayar per hari (zona waktu aplikasi), hari kosong diisi 0. */
export async function getDailySeries(days: number, clipperId?: string): Promise<DailyPoint[]> {
  const now = new Date();
  const since = new Date(now.getTime() - (days - 1) * DAY_MS);
  since.setUTCHours(0, 0, 0, 0);
  const offset = tzOffsetMinutes(APP_TIMEZONE, now);

  const rows = clipperId
    ? await prisma.$queryRaw<DailyRow[]>`
        SELECT DATE_FORMAT(DATE_ADD(s.createdAt, INTERVAL ${offset} MINUTE), '%Y-%m-%d') AS d,
               SUM(s.calculatedEarnings) AS e, SUM(s.deltaViews) AS v
        FROM ViewSnapshot s JOIN ClipSubmission c ON c.id = s.submissionId
        WHERE s.createdAt >= ${since} AND c.clipperId = ${clipperId}
        GROUP BY d ORDER BY d`
    : await prisma.$queryRaw<DailyRow[]>`
        SELECT DATE_FORMAT(DATE_ADD(s.createdAt, INTERVAL ${offset} MINUTE), '%Y-%m-%d') AS d,
               SUM(s.calculatedEarnings) AS e, SUM(s.deltaViews) AS v
        FROM ViewSnapshot s
        WHERE s.createdAt >= ${since}
        GROUP BY d ORDER BY d`;

  const map = new Map(rows.map((r) => [String(r.d), { e: Number(r.e ?? 0), v: Number(r.v ?? 0) }]));
  const out: DailyPoint[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const date = new Date(now.getTime() - i * DAY_MS);
    const key = localDateKey(date);
    const hit = map.get(key);
    out.push({ date: key, label: dayLabel.format(date), Pendapatan: hit?.e ?? 0, Views: hit?.v ?? 0 });
  }
  return out;
}

export type PlatformSlice = { platform: Platform; views: number; earned: number; submissions: number };

export async function getPlatformBreakdown(clipperId?: string): Promise<PlatformSlice[]> {
  const rows = await prisma.clipSubmission.groupBy({
    by: ["platform"],
    where: { status: { in: PAID_STATUSES }, ...(clipperId ? { clipperId } : {}) },
    _sum: { currentViews: true, totalEarned: true },
    _count: { _all: true },
  });
  return PLATFORMS.map((p) => {
    const r = rows.find((x) => x.platform === p);
    return {
      platform: p,
      views: r?._sum.currentViews ?? 0,
      earned: Number(r?._sum.totalEarned ?? 0),
      submissions: r?._count._all ?? 0,
    };
  });
}

export async function getTopCampaigns(limit = 5) {
  const rows = await prisma.clipSubmission.groupBy({
    by: ["campaignId"],
    where: { status: { in: PAID_STATUSES } },
    _sum: { currentViews: true, totalEarned: true },
    orderBy: { _sum: { currentViews: "desc" } },
    take: limit,
  });
  const campaigns = await prisma.campaign.findMany({
    where: { id: { in: rows.map((r) => r.campaignId) } },
    select: { id: true, title: true },
  });
  const titles = new Map(campaigns.map((c) => [c.id, c.title]));
  return rows.map((r) => ({
    id: r.campaignId,
    title: titles.get(r.campaignId) ?? "Kampanye",
    views: r._sum.currentViews ?? 0,
    earned: Number(r._sum.totalEarned ?? 0),
  }));
}

export async function getTopClippers(limit = 5) {
  const rows = await prisma.clipSubmission.groupBy({
    by: ["clipperId"],
    where: { status: { in: PAID_STATUSES } },
    _sum: { currentViews: true, totalEarned: true },
    orderBy: { _sum: { totalEarned: "desc" } },
    take: limit,
  });
  const users = await prisma.user.findMany({
    where: { id: { in: rows.map((r) => r.clipperId) } },
    select: { id: true, name: true },
  });
  const names = new Map(users.map((u) => [u.id, u.name]));
  return rows.map((r) => ({
    id: r.clipperId,
    name: names.get(r.clipperId) ?? "Clipper",
    views: r._sum.currentViews ?? 0,
    earned: Number(r._sum.totalEarned ?? 0),
  }));
}

export type AdminOverview = {
  activeCampaigns: number;
  budgetTotal: number;
  budgetUsed: number;
  clipperBalance: number;
  pendingPayoutCount: number;
  pendingPayoutAmount: number;
  pendingSubmissions: number;
  pendingSocialAccounts: number;
  totalPaidOut: number;
  activeClippers: number;
  totalViews: number;
};

export async function getAdminOverview(): Promise<AdminOverview> {
  const [activeCampaigns, budget, balance, pendingPayouts, pendingSubmissions, pendingSocialAccounts, paidOut, activeClippers, views] =
    await Promise.all([
      prisma.campaign.count({ where: { status: "ACTIVE" } }),
      prisma.campaign.aggregate({
        where: { status: { in: ["ACTIVE", "PAUSED_BUDGET", "PAUSED_MANUAL"] } },
        _sum: { totalBudget: true, usedBudget: true },
      }),
      prisma.walletLedger.aggregate({ _sum: { amount: true } }),
      prisma.payoutRequest.aggregate({ where: { status: "PENDING" }, _count: { _all: true }, _sum: { amountRequested: true } }),
      prisma.clipSubmission.count({ where: { status: "PENDING_REVIEW" } }),
      prisma.socialAccount.count({ where: { status: "PENDING" } }),
      prisma.payoutRequest.aggregate({ where: { status: "APPROVED_PAID" }, _sum: { netTransferAmount: true } }),
      prisma.user.count({ where: { role: "CLIPPER", isActive: true } }),
      prisma.clipSubmission.aggregate({ where: { status: { in: PAID_STATUSES } }, _sum: { currentViews: true } }),
    ]);

  return {
    activeCampaigns,
    budgetTotal: Number(budget._sum.totalBudget ?? 0),
    budgetUsed: Number(budget._sum.usedBudget ?? 0),
    clipperBalance: Number(balance._sum.amount ?? 0),
    pendingPayoutCount: pendingPayouts._count._all,
    pendingPayoutAmount: Number(pendingPayouts._sum.amountRequested ?? 0),
    pendingSubmissions,
    pendingSocialAccounts,
    totalPaidOut: Number(paidOut._sum.netTransferAmount ?? 0),
    activeClippers,
    totalViews: views._sum.currentViews ?? 0,
  };
}

export async function getClipperStats(clipperId: string) {
  const [views, byStatus, top] = await Promise.all([
    prisma.clipSubmission.aggregate({ where: { clipperId, status: { in: PAID_STATUSES } }, _sum: { currentViews: true } }),
    prisma.clipSubmission.groupBy({ by: ["status"], where: { clipperId }, _count: { _all: true } }),
    prisma.clipSubmission.findMany({
      where: { clipperId, status: { in: PAID_STATUSES } },
      orderBy: { currentViews: "desc" },
      take: 5,
      select: { id: true, videoUrl: true, platform: true, currentViews: true, totalEarned: true, campaign: { select: { title: true } } },
    }),
  ]);
  return {
    totalViews: views._sum.currentViews ?? 0,
    byStatus: Object.fromEntries(byStatus.map((s) => [s.status, s._count._all])) as Record<string, number>,
    topSubmissions: top.map((t) => ({ ...t, totalEarned: Number(t.totalEarned) })),
  };
}

export type PublicStats = { totalEarnings: number; totalViews: number; activeCampaigns: number; clippers: number };

export async function getPublicStats(): Promise<PublicStats> {
  const [earned, views, activeCampaigns, clippers] = await Promise.all([
    prisma.walletLedger.aggregate({ where: { type: "EARNING_CREDIT" }, _sum: { amount: true } }),
    prisma.clipSubmission.aggregate({ where: { status: { in: PAID_STATUSES } }, _sum: { currentViews: true } }),
    prisma.campaign.count({ where: { status: "ACTIVE" } }),
    prisma.user.count({ where: { role: "CLIPPER", isActive: true } }),
  ]);
  return {
    totalEarnings: Number(earned._sum.amount ?? 0),
    totalViews: views._sum.currentViews ?? 0,
    activeCampaigns,
    clippers,
  };
}
