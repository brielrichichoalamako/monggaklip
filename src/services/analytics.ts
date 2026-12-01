import "server-only";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  APP_TIMEZONE,
  EARNING_LEDGER_TYPES,
  ESTIMATE_READING_STATUSES,
  PAID_SUBMISSION_STATUSES,
  PLATFORMS,
  type PerformanceRange,
  type Platform,
  type SettlementMode,
} from "@/lib/constants";
import { paginate } from "@/lib/pagination";
import { localDateKey } from "@/lib/scrapePolicy";
import { periodLabel, periodRange, periodShortLabel, recentPeriodKeys, tzOffsetMinutes } from "@/lib/period";

const DAY_MS = 24 * 60 * 60 * 1000;
const PAID = [...PAID_SUBMISSION_STATUSES];
const ESTIMATE = [...ESTIMATE_READING_STATUSES];

// ---------- Performa (SSOT untuk grafik dan tabel analitik clipper dan admin) ----------

export type PerformanceFilter = {
  clipperId?: string;
  campaignId?: string;
  submissionId?: string;
  range: PerformanceRange;
  /** Halaman tabel video. Kosongkan kalau pemanggil tidak menampilkan tabel itu. */
  videoPage?: number;
};

export type PerformancePoint = {
  key: string;
  label: string;
  /** Views yang sudah diperiksa dan dihitung. */
  views: number;
  /** Pendapatan dari views tersebut (masuk saldo atau menunggu tutup buku). */
  earned: number;
  /** Perkiraan pendapatan dari views yang menunggu verifikasi admin. */
  estimate: number;
  estimateViews: number;
  /** Garis putus-putus: pendapatan + perkiraan. Null sebelum ada perkiraan, supaya garisnya hanya muncul saat relevan. */
  projected: number | null;
};

export type PerformanceTotals = {
  /** Dalam rentang terpilih. */
  views: number;
  earned: number;
  /** Semua yang menunggu verifikasi, tidak dibatasi rentang. */
  estimate: number;
  estimateViews: number;
  /** Pendapatan kampanye bulanan yang menunggu tutup buku. */
  accrued: number;
  /** Sepanjang waktu. */
  allTimeViews: number;
  allTimeEarned: number;
  campaignsJoined: number;
  activeVideos: number;
  videos: number;
};

export type CampaignPerformance = {
  campaignId: string;
  title: string;
  settlementMode: SettlementMode;
  videos: number;
  allTimeViews: number;
  allTimeEarned: number;
  views: number;
  earned: number;
  estimate: number;
};

export type VideoPerformance = {
  submissionId: string;
  videoUrl: string;
  platform: Platform;
  status: string;
  campaignId: string;
  campaignTitle: string;
  clipperName: string;
  allTimeViews: number;
  allTimeEarned: number;
  views: number;
  earned: number;
  estimate: number;
  estimateViews: number;
};

export type Performance = {
  granularity: "day" | "month";
  series: PerformancePoint[];
  totals: PerformanceTotals;
  byCampaign: CampaignPerformance[];
  byVideo: VideoPerformance[];
  videoPage: number;
  videoPageCount: number;
  videoTotal: number;
};

function submissionConditions(f: PerformanceFilter): Prisma.Sql[] {
  const conds: Prisma.Sql[] = [];
  if (f.clipperId) conds.push(Prisma.sql`c.clipperId = ${f.clipperId}`);
  if (f.campaignId) conds.push(Prisma.sql`c.campaignId = ${f.campaignId}`);
  if (f.submissionId) conds.push(Prisma.sql`c.id = ${f.submissionId}`);
  return conds;
}

function andAll(conds: Prisma.Sql[]): Prisma.Sql {
  return conds.length ? Prisma.join(conds, " AND ") : Prisma.sql`1 = 1`;
}

function submissionWhere(f: PerformanceFilter): Prisma.ClipSubmissionWhereInput {
  return {
    ...(f.clipperId ? { clipperId: f.clipperId } : {}),
    ...(f.campaignId ? { campaignId: f.campaignId } : {}),
    ...(f.submissionId ? { id: f.submissionId } : {}),
  };
}

const dayLabel = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", timeZone: APP_TIMEZONE });

type Bucket = { key: string; label: string };

/** Ember waktu untuk rentang terpilih, beserta awal rentang (UTC). */
function buildBuckets(range: PerformanceRange, now: Date): { granularity: "day" | "month"; buckets: Bucket[]; since: Date } {
  if (range === "12m") {
    const keys = recentPeriodKeys(12, now);
    return {
      granularity: "month",
      buckets: keys.map((k) => ({ key: k, label: periodShortLabel(k) })),
      since: periodRange(keys[0] ?? "1970-01").start,
    };
  }
  const days = range === "90d" ? 90 : 30;
  const buckets: Bucket[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(now.getTime() - i * DAY_MS);
    buckets.push({ key: localDateKey(d), label: dayLabel.format(d) });
  }
  const [y, m, d] = (buckets[0]?.key ?? "1970-01-01").split("-").map(Number);
  const localMidnight = Date.UTC(y ?? 1970, (m ?? 1) - 1, d ?? 1);
  const since = new Date(localMidnight - tzOffsetMinutes(APP_TIMEZONE, new Date(localMidnight)) * 60_000);
  return { granularity: "day", buckets, since };
}

type SeriesRow = { k: string; v: unknown; e: unknown };
type GroupRow = { id: string; v: unknown; e: unknown };

export async function getPerformance(filter: PerformanceFilter, now = new Date()): Promise<Performance> {
  const { granularity, buckets, since } = buildBuckets(filter.range, now);
  const offset = tzOffsetMinutes(APP_TIMEZONE, now);
  const fmt = granularity === "month" ? "%Y-%m" : "%Y-%m-%d";
  const where = andAll(submissionConditions(filter));
  const subWhere = submissionWhere(filter);

  const [snapSeries, estSeries, snapByCampaign, estByCampaign, estTotal, accrued, allTime, campaignsJoined, activeVideos, videos] =
    await Promise.all([
      prisma.$queryRaw<SeriesRow[]>`
        SELECT DATE_FORMAT(DATE_ADD(s.observedAt, INTERVAL ${offset} MINUTE), ${fmt}) AS k,
               SUM(s.deltaViews) AS v, SUM(s.calculatedEarnings) AS e
        FROM ViewSnapshot s JOIN ClipSubmission c ON c.id = s.submissionId
        WHERE s.settlementStatus != 'VOIDED' AND s.observedAt >= ${since} AND ${where}
        GROUP BY k`,
      prisma.$queryRaw<SeriesRow[]>`
        SELECT DATE_FORMAT(DATE_ADD(r.updatedAt, INTERVAL ${offset} MINUTE), ${fmt}) AS k,
               SUM(r.deltaViews) AS v, SUM(r.estimatedEarnings) AS e
        FROM ViewReading r JOIN ClipSubmission c ON c.id = r.submissionId
        WHERE r.status IN (${Prisma.join(ESTIMATE)}) AND r.updatedAt >= ${since} AND ${where}
        GROUP BY k`,
      prisma.$queryRaw<GroupRow[]>`
        SELECT c.campaignId AS id, SUM(s.deltaViews) AS v, SUM(s.calculatedEarnings) AS e
        FROM ViewSnapshot s JOIN ClipSubmission c ON c.id = s.submissionId
        WHERE s.settlementStatus != 'VOIDED' AND s.observedAt >= ${since} AND ${where}
        GROUP BY c.campaignId`,
      prisma.$queryRaw<GroupRow[]>`
        SELECT c.campaignId AS id, SUM(r.deltaViews) AS v, SUM(r.estimatedEarnings) AS e
        FROM ViewReading r JOIN ClipSubmission c ON c.id = r.submissionId
        WHERE r.status IN (${Prisma.join(ESTIMATE)}) AND ${where}
        GROUP BY c.campaignId`,
      prisma.$queryRaw<{ v: unknown; e: unknown }[]>`
        SELECT SUM(r.deltaViews) AS v, SUM(r.estimatedEarnings) AS e
        FROM ViewReading r JOIN ClipSubmission c ON c.id = r.submissionId
        WHERE r.status IN (${Prisma.join(ESTIMATE)}) AND ${where}`,
      prisma.$queryRaw<{ e: unknown }[]>`
        SELECT SUM(s.calculatedEarnings) AS e
        FROM ViewSnapshot s JOIN ClipSubmission c ON c.id = s.submissionId
        WHERE s.settlementStatus = 'UNSETTLED' AND ${where}`,
      prisma.clipSubmission.aggregate({ where: { ...subWhere, status: { in: PAID } }, _sum: { currentViews: true, totalEarned: true } }),
      prisma.clipSubmission.findMany({
        where: { ...subWhere, status: { not: "REJECTED" } },
        distinct: ["campaignId"],
        select: { campaignId: true },
      }),
      prisma.clipSubmission.count({ where: { ...subWhere, status: "APPROVED" } }),
      prisma.clipSubmission.count({ where: { ...subWhere, status: { in: PAID } } }),
    ]);

  // Seri: views dan pendapatan per ember, perkiraan sebagai garis terpisah.
  const snapMap = new Map(snapSeries.map((r) => [String(r.k), r]));
  const estMap = new Map(estSeries.map((r) => [String(r.k), r]));
  const firstEstimateIdx = buckets.findIndex((b) => Number(estMap.get(b.key)?.e ?? 0) > 0);
  const series: PerformancePoint[] = buckets.map((b, i) => {
    const s = snapMap.get(b.key);
    const e = estMap.get(b.key);
    const earned = Number(s?.e ?? 0);
    const estimate = Number(e?.e ?? 0);
    // Garis perkiraan mulai satu titik sebelum perkiraan pertama, supaya tersambung ke garis pendapatan.
    const showProjected = firstEstimateIdx >= 0 && i >= Math.max(0, firstEstimateIdx - 1);
    return {
      key: b.key,
      label: b.label,
      views: Number(s?.v ?? 0),
      earned,
      estimate,
      estimateViews: Number(e?.v ?? 0),
      projected: showProjected ? earned + estimate : null,
    };
  });

  // Tabel per kampanye, dan satu halaman video. Agregasi per video hanya untuk baris halaman itu.
  const [campaignAgg, videoPage] = await Promise.all([
    prisma.clipSubmission.groupBy({
      by: ["campaignId"],
      where: { ...subWhere, status: { in: PAID } },
      _sum: { currentViews: true, totalEarned: true },
      _count: { _all: true },
    }),
    loadVideoPage(filter.videoPage, subWhere, since),
  ]);

  const campaignIds = [...new Set([...campaignAgg.map((c) => c.campaignId), ...snapByCampaign.map((r) => r.id), ...estByCampaign.map((r) => r.id)])];
  const campaigns = campaignIds.length
    ? await prisma.campaign.findMany({ where: { id: { in: campaignIds } }, select: { id: true, title: true, settlementMode: true } })
    : [];
  const campaignMap = new Map(campaigns.map((c) => [c.id, c]));
  const aggMap = new Map(campaignAgg.map((c) => [c.campaignId, c]));
  const snapCampaignMap = new Map(snapByCampaign.map((r) => [r.id, r]));
  const estCampaignMap = new Map(estByCampaign.map((r) => [r.id, r]));

  const byCampaign: CampaignPerformance[] = campaignIds
    .map((id) => {
      const c = campaignMap.get(id);
      const a = aggMap.get(id);
      return {
        campaignId: id,
        title: c?.title ?? "Kampanye",
        settlementMode: (c?.settlementMode === "MONTHLY" ? "MONTHLY" : "PER_VIDEO") as SettlementMode,
        videos: a?._count._all ?? 0,
        allTimeViews: a?._sum.currentViews ?? 0,
        allTimeEarned: Number(a?._sum.totalEarned ?? 0),
        views: Number(snapCampaignMap.get(id)?.v ?? 0),
        earned: Number(snapCampaignMap.get(id)?.e ?? 0),
        estimate: Number(estCampaignMap.get(id)?.e ?? 0),
      };
    })
    .sort((a, b) => b.allTimeViews - a.allTimeViews);

  return {
    granularity,
    series,
    totals: {
      views: series.reduce((a, p) => a + p.views, 0),
      earned: series.reduce((a, p) => a + p.earned, 0),
      estimate: Number(estTotal[0]?.e ?? 0),
      estimateViews: Number(estTotal[0]?.v ?? 0),
      accrued: Number(accrued[0]?.e ?? 0),
      allTimeViews: allTime._sum.currentViews ?? 0,
      allTimeEarned: Number(allTime._sum.totalEarned ?? 0),
      campaignsJoined: campaignsJoined.length,
      activeVideos,
      videos,
    },
    byCampaign,
    byVideo: videoPage.items,
    videoPage: videoPage.page,
    videoPageCount: videoPage.pageCount,
    videoTotal: videoPage.total,
  };
}

const videoSelect = {
  id: true,
  videoUrl: true,
  platform: true,
  status: true,
  currentViews: true,
  totalEarned: true,
  campaign: { select: { id: true, title: true } },
  clipper: { select: { name: true } },
} satisfies Prisma.ClipSubmissionSelect;

/** Satu halaman video, plus views dan perkiraan hanya untuk id di halaman itu. */
async function loadVideoPage(
  page: number | undefined,
  subWhere: Prisma.ClipSubmissionWhereInput,
  since: Date,
): Promise<{ items: VideoPerformance[]; page: number; pageCount: number; total: number }> {
  if (page == null) return { items: [], page: 1, pageCount: 1, total: 0 };

  const where: Prisma.ClipSubmissionWhereInput = {
    ...subWhere,
    OR: [{ status: { in: PAID } }, { readings: { some: { status: { in: ESTIMATE } } } }],
  };
  const total = await prisma.clipSubmission.count({ where });
  const pg = paginate(page, total);
  if (total === 0) return { items: [], page: pg.page, pageCount: pg.pageCount, total: 0 };

  const rows = await prisma.clipSubmission.findMany({
    where,
    orderBy: [{ currentViews: "desc" }, { createdAt: "desc" }],
    skip: pg.skip,
    take: pg.take,
    select: videoSelect,
  });
  const ids = rows.map((r) => r.id);
  if (ids.length === 0) return { items: [], page: pg.page, pageCount: pg.pageCount, total };
  const [snapByVideo, estByVideo] = await Promise.all([
    prisma.$queryRaw<GroupRow[]>`
      SELECT s.submissionId AS id, SUM(s.deltaViews) AS v, SUM(s.calculatedEarnings) AS e
      FROM ViewSnapshot s
      WHERE s.settlementStatus != 'VOIDED' AND s.observedAt >= ${since} AND s.submissionId IN (${Prisma.join(ids)})
      GROUP BY s.submissionId`,
    prisma.$queryRaw<GroupRow[]>`
      SELECT r.submissionId AS id, SUM(r.deltaViews) AS v, SUM(r.estimatedEarnings) AS e
      FROM ViewReading r
      WHERE r.status IN (${Prisma.join(ESTIMATE)}) AND r.submissionId IN (${Prisma.join(ids)})
      GROUP BY r.submissionId`,
  ]);
  const snapVideoMap = new Map(snapByVideo.map((r) => [r.id, r]));
  const estVideoMap = new Map(estByVideo.map((r) => [r.id, r]));

  return {
    page: pg.page,
    pageCount: pg.pageCount,
    total,
    items: rows.map((v) => ({
      submissionId: v.id,
      videoUrl: v.videoUrl,
      platform: v.platform as Platform,
      status: v.status,
      campaignId: v.campaign.id,
      campaignTitle: v.campaign.title,
      clipperName: v.clipper.name,
      allTimeViews: v.currentViews,
      allTimeEarned: Number(v.totalEarned),
      views: Number(snapVideoMap.get(v.id)?.v ?? 0),
      earned: Number(snapVideoMap.get(v.id)?.e ?? 0),
      estimate: Number(estVideoMap.get(v.id)?.e ?? 0),
      estimateViews: Number(estVideoMap.get(v.id)?.v ?? 0),
    })),
  };
}

export type MonthlyHistoryRow = {
  periodKey: string;
  label: string;
  views: number;
  earned: number;
  /** Bagian dari `earned` yang masih menunggu tutup buku. */
  accrued: number;
  campaigns: number;
  videos: number;
};

/** Riwayat per bulan: views, pendapatan, jumlah kampanye dan video yang menghasilkan. */
export async function getMonthlyHistory(filter: Omit<PerformanceFilter, "range">, limit = 12): Promise<MonthlyHistoryRow[]> {
  const where = andAll(submissionConditions({ ...filter, range: "12m" }));
  const rows = await prisma.$queryRaw<
    { periodKey: string; v: unknown; e: unknown; u: unknown; nc: unknown; nv: unknown }[]
  >`
    SELECT s.periodKey AS periodKey, SUM(s.deltaViews) AS v, SUM(s.calculatedEarnings) AS e,
           SUM(CASE WHEN s.settlementStatus = 'UNSETTLED' THEN s.calculatedEarnings ELSE 0 END) AS u,
           COUNT(DISTINCT c.campaignId) AS nc, COUNT(DISTINCT s.submissionId) AS nv
    FROM ViewSnapshot s JOIN ClipSubmission c ON c.id = s.submissionId
    WHERE s.settlementStatus != 'VOIDED' AND s.deltaViews > 0 AND ${where}
    GROUP BY s.periodKey
    ORDER BY s.periodKey DESC
    LIMIT ${limit}`;
  return rows.map((r) => ({
    periodKey: r.periodKey,
    label: periodLabel(r.periodKey),
    views: Number(r.v ?? 0),
    earned: Number(r.e ?? 0),
    accrued: Number(r.u ?? 0),
    campaigns: Number(r.nc ?? 0),
    videos: Number(r.nv ?? 0),
  }));
}

export type FilterOption = { value: string; label: string };

/** Pilihan filter: kampanye, video (menyempit sesuai kampanye), dan clipper (khusus admin). */
export async function getPerformanceFilterOptions(params: {
  clipperId?: string;
  campaignId?: string;
  includeClippers?: boolean;
}): Promise<{ campaigns: FilterOption[]; videos: FilterOption[]; clippers: FilterOption[] }> {
  const base: Prisma.ClipSubmissionWhereInput = {
    status: { not: "REJECTED" },
    ...(params.clipperId ? { clipperId: params.clipperId } : {}),
  };
  const [campaignRows, videoRows, clipperRows] = await Promise.all([
    prisma.clipSubmission.findMany({ where: base, distinct: ["campaignId"], select: { campaign: { select: { id: true, title: true } } } }),
    params.campaignId
      ? prisma.clipSubmission.findMany({
          where: { ...base, campaignId: params.campaignId },
          orderBy: { currentViews: "desc" },
          take: 200,
          select: { id: true, videoUrl: true, socialAccount: { select: { username: true } } },
        })
      : Promise.resolve([]),
    params.includeClippers
      ? prisma.user.findMany({
          where: { role: "CLIPPER", submissions: { some: { status: { not: "REJECTED" } } } },
          orderBy: { name: "asc" },
          select: { id: true, name: true },
        })
      : Promise.resolve([]),
  ]);
  return {
    campaigns: campaignRows.map((r) => ({ value: r.campaign.id, label: r.campaign.title })).sort((a, b) => a.label.localeCompare(b.label)),
    videos: videoRows.map((v) => ({ value: v.id, label: `@${v.socialAccount.username} · ${v.videoUrl.replace(/^https?:\/\/(www\.)?/, "").slice(0, 48)}` })),
    clippers: clipperRows.map((c) => ({ value: c.id, label: c.name })),
  };
}

// ---------- Ringkasan lain ----------

export type PlatformSlice = { platform: Platform; views: number; earned: number; submissions: number };

export async function getPlatformBreakdown(clipperId?: string): Promise<PlatformSlice[]> {
  const rows = await prisma.clipSubmission.groupBy({
    by: ["platform"],
    where: { status: { in: PAID }, ...(clipperId ? { clipperId } : {}) },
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
    where: { status: { in: PAID } },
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
    where: { status: { in: PAID } },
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
      prisma.clipSubmission.aggregate({ where: { status: { in: PAID } }, _sum: { currentViews: true } }),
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
    prisma.clipSubmission.aggregate({ where: { clipperId, status: { in: PAID } }, _sum: { currentViews: true } }),
    prisma.clipSubmission.groupBy({ by: ["status"], where: { clipperId }, _count: { _all: true } }),
    prisma.clipSubmission.findMany({
      where: { clipperId, status: { in: PAID } },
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
    prisma.walletLedger.aggregate({ where: { type: { in: [...EARNING_LEDGER_TYPES] } }, _sum: { amount: true } }),
    prisma.clipSubmission.aggregate({ where: { status: { in: PAID } }, _sum: { currentViews: true } }),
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
