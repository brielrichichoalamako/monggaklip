import "server-only";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { resolveAnalyticsWindow, type AnalyticsWindow } from "@/lib/analytics-window";
import {
  APP_TIMEZONE,
  CAMPAIGN_STATUSES,
  EARNING_LEDGER_TYPES,
  ESTIMATE_READING_STATUSES,
  PAID_SUBMISSION_STATUSES,
  PLATFORMS,
  type CampaignStatus,
  type Platform,
  type SettlementMode,
} from "@/lib/constants";
import { roundMoney } from "@/lib/finance";
import { paginate, type Paginated } from "@/lib/pagination";
import { periodLabel, tzOffsetMinutes } from "@/lib/period";
import { getEarningsTotals } from "@/services/earnings";
import { getAccruedTotal } from "@/services/settlements";
import { getHeldAmounts } from "@/services/wallet";

const PAID = [...PAID_SUBMISSION_STATUSES];
const ESTIMATE = [...ESTIMATE_READING_STATUSES];

// ---------- Performa (SSOT untuk grafik dan tabel analitik clipper dan admin) ----------

export type PerformanceFilter = {
  clipperId?: string;
  campaignId?: string;
  submissionId?: string;
  platform?: Platform;
  /** Preset 30d, 90d, atau 12m. Diabaikan jika `from` dan `to` valid. */
  range?: string;
  from?: string;
  to?: string;
  /** Halaman tabel video. Kosongkan kalau pemanggil tidak menampilkan tabel itu. */
  videoPage?: number;
  /** Halaman tabel kampanye. Kosong = halaman pertama. */
  campaignPage?: number;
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
  rangeLabel: string;
  series: PerformancePoint[];
  totals: PerformanceTotals;
  byCampaign: CampaignPerformance[];
  campaignPage: number;
  campaignPageCount: number;
  campaignTotal: number;
  byVideo: VideoPerformance[];
  videoPage: number;
  videoPageCount: number;
  videoTotal: number;
};

function submissionConditions(f: {
  clipperId?: string;
  campaignId?: string;
  submissionId?: string;
  platform?: Platform;
}): Prisma.Sql[] {
  const conds: Prisma.Sql[] = [];
  if (f.clipperId) conds.push(Prisma.sql`c.clipperId = ${f.clipperId}`);
  if (f.campaignId) conds.push(Prisma.sql`c.campaignId = ${f.campaignId}`);
  if (f.submissionId) conds.push(Prisma.sql`c.id = ${f.submissionId}`);
  if (f.platform) conds.push(Prisma.sql`c.platform = ${f.platform}`);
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
    ...(f.platform ? { platform: f.platform } : {}),
  };
}

type SeriesRow = { k: string; v: unknown; e: unknown };
type GroupRow = { id: string; v: unknown; e: unknown };

export async function getPerformance(filter: PerformanceFilter, now = new Date()): Promise<Performance> {
  const window = resolveAnalyticsWindow({ range: filter.range, from: filter.from, to: filter.to }, now);
  const { granularity, buckets, since, until } = window;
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
        WHERE s.settlementStatus != 'VOIDED' AND s.observedAt >= ${since} AND s.observedAt < ${until} AND ${where}
        GROUP BY k`,
      prisma.$queryRaw<SeriesRow[]>`
        SELECT DATE_FORMAT(DATE_ADD(r.updatedAt, INTERVAL ${offset} MINUTE), ${fmt}) AS k,
               SUM(r.deltaViews) AS v, SUM(r.estimatedEarnings) AS e
        FROM ViewReading r JOIN ClipSubmission c ON c.id = r.submissionId
        WHERE r.status IN (${Prisma.join(ESTIMATE)}) AND r.updatedAt >= ${since} AND r.updatedAt < ${until} AND ${where}
        GROUP BY k`,
      prisma.$queryRaw<GroupRow[]>`
        SELECT c.campaignId AS id, SUM(s.deltaViews) AS v, SUM(s.calculatedEarnings) AS e
        FROM ViewSnapshot s JOIN ClipSubmission c ON c.id = s.submissionId
        WHERE s.settlementStatus != 'VOIDED' AND s.observedAt >= ${since} AND s.observedAt < ${until} AND ${where}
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
      getEarningsTotals(subWhere),
      prisma.clipSubmission.aggregate({ where: { ...subWhere, status: { in: PAID } }, _sum: { currentViews: true, totalEarned: true } }),
      prisma.clipSubmission.findMany({
        where: { ...subWhere, status: { not: "REJECTED" } },
        distinct: ["campaignId"],
        select: { campaignId: true },
      }),
      prisma.clipSubmission.count({ where: { ...subWhere, status: "APPROVED", campaign: { status: "ACTIVE" } } }),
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
    loadVideoPage(filter.videoPage, subWhere, since, until),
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
        settlementMode: "MONTHLY" as SettlementMode,
        videos: a?._count._all ?? 0,
        allTimeViews: a?._sum.currentViews ?? 0,
        allTimeEarned: Number(a?._sum.totalEarned ?? 0),
        views: Number(snapCampaignMap.get(id)?.v ?? 0),
        earned: Number(snapCampaignMap.get(id)?.e ?? 0),
        estimate: Number(estCampaignMap.get(id)?.e ?? 0),
      };
    })
    .sort((a, b) => b.allTimeViews - a.allTimeViews);

  const campaignPg = paginate(filter.campaignPage ?? 1, byCampaign.length);

  return {
    granularity,
    rangeLabel: window.label,
    series,
    totals: {
      views: series.reduce((a, p) => a + p.views, 0),
      earned: series.reduce((a, p) => a + p.earned, 0),
      estimate: Number(estTotal[0]?.e ?? 0),
      estimateViews: Number(estTotal[0]?.v ?? 0),
      accrued: accrued.unsettled,
      allTimeViews: allTime._sum.currentViews ?? 0,
      allTimeEarned: Number(allTime._sum.totalEarned ?? 0),
      campaignsJoined: campaignsJoined.length,
      activeVideos,
      videos,
    },
    byCampaign: byCampaign.slice(campaignPg.skip, campaignPg.skip + campaignPg.take),
    campaignPage: campaignPg.page,
    campaignPageCount: campaignPg.pageCount,
    campaignTotal: byCampaign.length,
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
  until: Date,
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
      WHERE s.settlementStatus != 'VOIDED' AND s.observedAt >= ${since} AND s.observedAt < ${until} AND s.submissionId IN (${Prisma.join(ids)})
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

/** Riwayat per bulan. Jika `window` diisi, hanya bulan yang kena rentang itu. */
export async function getMonthlyHistory(
  filter: { clipperId?: string; campaignId?: string; submissionId?: string; platform?: Platform },
  window?: Pick<AnalyticsWindow, "since" | "until">,
): Promise<MonthlyHistoryRow[]> {
  const where = andAll(submissionConditions(filter));
  const periodFilter = window
    ? Prisma.sql`AND s.observedAt >= ${window.since} AND s.observedAt < ${window.until}`
    : Prisma.empty;
  const limit = window ? Prisma.empty : Prisma.sql`LIMIT 12`;
  const rows = await prisma.$queryRaw<
    { periodKey: string; v: unknown; e: unknown; u: unknown; nc: unknown; nv: unknown }[]
  >`
    SELECT s.periodKey AS periodKey, SUM(s.deltaViews) AS v, SUM(s.calculatedEarnings) AS e,
           SUM(CASE WHEN s.settlementStatus = 'UNSETTLED' THEN s.calculatedEarnings ELSE 0 END) AS u,
           COUNT(DISTINCT c.campaignId) AS nc, COUNT(DISTINCT s.submissionId) AS nv
    FROM ViewSnapshot s JOIN ClipSubmission c ON c.id = s.submissionId
    WHERE s.settlementStatus != 'VOIDED' AND s.deltaViews > 0 AND ${where} ${periodFilter}
    GROUP BY s.periodKey
    ORDER BY s.periodKey DESC
    ${limit}`;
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
  const [activeCampaigns, budget, balance, pendingPayouts, pendingSubmissions, pendingSocialAccounts, paidOut, activeClippers, views, heldAmounts] =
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
      getHeldAmounts(),
    ]);

  return {
    activeCampaigns,
    budgetTotal: Number(budget._sum.totalBudget ?? 0),
    budgetUsed: Number(budget._sum.usedBudget ?? 0),
    // Saldo tersedia semua clipper: dana yang ditahan untuk transfer yang belum selesai tidak dihitung (sudah ada di pendingPayoutAmount).
    clipperBalance: roundMoney(Number(balance._sum.amount ?? 0) - [...heldAmounts.values()].reduce((a, b) => a + b, 0)),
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

// ---------- Uang admin: menyusun saldo, pencairan, dan pendapatan yang sudah ada ----------

export type AdminFinance = {
  paidInRange: number;
  paidCountInRange: number;
  earnedToWalletInRange: number;
  balanceNow: number;
  pendingPayoutAmount: number;
  pendingPayoutCount: number;
  accruedNow: number;
  accruedClippers: number;
};

function paidWhere(window: AnalyticsWindow, userId?: string): Prisma.PayoutRequestWhereInput {
  return {
    status: "APPROVED_PAID",
    ...(userId ? { userId } : {}),
    OR: [
      { processedAt: { gte: window.since, lt: window.until } },
      { processedAt: null, createdAt: { gte: window.since, lt: window.until } },
    ],
  };
}

/** Sudah dicairkan satu clipper pada rentang. Rumusnya sama dengan kartu uang global. */
export async function getClipperPaidInRange(userId: string, window: AnalyticsWindow): Promise<number> {
  const paid = await prisma.payoutRequest.aggregate({
    where: paidWhere(window, userId),
    _sum: { netTransferAmount: true },
  });
  return roundMoney(Number(paid._sum.netTransferAmount ?? 0));
}

/** Sudah dicairkan dan pendapatan masuk saldo pada rentang. Saldo dan antrean tetap angka saat ini. */
export async function getAdminFinance(window: AnalyticsWindow): Promise<AdminFinance> {
  const [overview, accrued, paid, earned] = await Promise.all([
    getAdminOverview(),
    getAccruedTotal(),
    prisma.payoutRequest.aggregate({ where: paidWhere(window), _sum: { netTransferAmount: true }, _count: { _all: true } }),
    prisma.walletLedger.aggregate({
      where: { type: { in: [...EARNING_LEDGER_TYPES] }, createdAt: { gte: window.since, lt: window.until } },
      _sum: { amount: true },
    }),
  ]);
  return {
    paidInRange: roundMoney(Number(paid._sum.netTransferAmount ?? 0)),
    paidCountInRange: paid._count._all,
    earnedToWalletInRange: roundMoney(Number(earned._sum.amount ?? 0)),
    balanceNow: overview.clipperBalance,
    pendingPayoutAmount: overview.pendingPayoutAmount,
    pendingPayoutCount: overview.pendingPayoutCount,
    accruedNow: accrued.amount,
    accruedClippers: accrued.clippers,
  };
}

export type ClipperFinanceSort = "pendapatan" | "views" | "dicairkan";

export type ClipperFinanceRow = {
  id: string;
  name: string;
  email: string;
  isActive: boolean;
  campaignsJoined: number;
  viewsInRange: number;
  earnedInRange: number;
  balanceNow: number;
  paidInRange: number;
  accruedNow: number;
};

function likeTerm(q: string): string {
  return `%${q.replace(/[\\%_]/g, (ch) => `\\${ch}`)}%`;
}

function clipperFilterSql(q?: string, status?: "active" | "inactive"): Prisma.Sql {
  const parts: Prisma.Sql[] = [Prisma.sql`u.role = 'CLIPPER'`];
  if (status === "active") parts.push(Prisma.sql`u.isActive = 1`);
  if (status === "inactive") parts.push(Prisma.sql`u.isActive = 0`);
  if (q) {
    const like = likeTerm(q);
    parts.push(Prisma.sql`(u.name LIKE ${like} OR u.email LIKE ${like})`);
  }
  return Prisma.join(parts, " AND ");
}

function clipperOrderSql(sort: ClipperFinanceSort): Prisma.Sql {
  if (sort === "views") return Prisma.sql`viewsInRange DESC, u.name ASC`;
  if (sort === "dicairkan") return Prisma.sql`paidInRange DESC, u.name ASC`;
  return Prisma.sql`earnedInRange DESC, u.name ASC`;
}

type ClipperSqlRow = {
  id: string;
  name: string;
  email: string;
  isActive: number | boolean;
  campaignsJoined: unknown;
  viewsInRange: unknown;
  earnedInRange: unknown;
  accruedNow: unknown;
  paidInRange: unknown;
  ledgerSum: unknown;
};

/** Daftar clipper untuk analitik. Saldo memakai dana ditahan yang sama dengan daftar clipper. */
export async function listClipperFinance(params: {
  q?: string;
  status?: "active" | "inactive";
  sort: ClipperFinanceSort;
  page: number;
  window: AnalyticsWindow;
}): Promise<Paginated<ClipperFinanceRow>> {
  const where = clipperFilterSql(params.q, params.status);
  const counted = await prisma.$queryRaw<{ n: unknown }[]>`SELECT COUNT(*) AS n FROM User u WHERE ${where}`;
  const total = Number(counted[0]?.n ?? 0);
  const pg = paginate(params.page, total);
  if (total === 0) return { items: [], total, page: pg.page, pageCount: pg.pageCount };

  const { since, until } = params.window;
  const order = clipperOrderSql(params.sort);
  const rows = await prisma.$queryRaw<ClipperSqlRow[]>`
    SELECT u.id, u.name, u.email, u.isActive,
      (SELECT COUNT(DISTINCT c.campaignId) FROM ClipSubmission c WHERE c.clipperId = u.id AND c.status <> 'REJECTED') AS campaignsJoined,
      (SELECT COALESCE(SUM(s.deltaViews), 0) FROM ViewSnapshot s JOIN ClipSubmission c ON c.id = s.submissionId
        WHERE c.clipperId = u.id AND s.settlementStatus <> 'VOIDED' AND s.observedAt >= ${since} AND s.observedAt < ${until}) AS viewsInRange,
      (SELECT COALESCE(SUM(s.calculatedEarnings), 0) FROM ViewSnapshot s JOIN ClipSubmission c ON c.id = s.submissionId
        WHERE c.clipperId = u.id AND s.settlementStatus <> 'VOIDED' AND s.observedAt >= ${since} AND s.observedAt < ${until}) AS earnedInRange,
      (SELECT COALESCE(SUM(s.calculatedEarnings), 0) FROM ViewSnapshot s JOIN ClipSubmission c ON c.id = s.submissionId
        WHERE c.clipperId = u.id AND s.settlementStatus = 'UNSETTLED') AS accruedNow,
      (SELECT COALESCE(SUM(p.netTransferAmount), 0) FROM PayoutRequest p
        WHERE p.userId = u.id AND p.status = 'APPROVED_PAID'
          AND COALESCE(p.processedAt, p.createdAt) >= ${since} AND COALESCE(p.processedAt, p.createdAt) < ${until}) AS paidInRange,
      (SELECT COALESCE(SUM(l.amount), 0) FROM WalletLedger l WHERE l.userId = u.id) AS ledgerSum
    FROM User u
    WHERE ${where}
    ORDER BY ${order}
    LIMIT ${pg.take} OFFSET ${pg.skip}`;

  const held = await getHeldAmounts(rows.map((r) => r.id));
  return {
    items: rows.map((r) => ({
      id: r.id,
      name: r.name,
      email: r.email,
      isActive: r.isActive === true || r.isActive === 1,
      campaignsJoined: Number(r.campaignsJoined ?? 0),
      viewsInRange: Number(r.viewsInRange ?? 0),
      earnedInRange: roundMoney(Number(r.earnedInRange ?? 0)),
      balanceNow: roundMoney(Number(r.ledgerSum ?? 0) - (held.get(r.id) ?? 0)),
      paidInRange: roundMoney(Number(r.paidInRange ?? 0)),
      accruedNow: roundMoney(Number(r.accruedNow ?? 0)),
    })),
    total,
    page: pg.page,
    pageCount: pg.pageCount,
  };
}

export type CampaignFinanceSort = "pendapatan" | "views";

export type CampaignFinanceRow = {
  id: string;
  title: string;
  status: CampaignStatus;
  budgetUsed: number;
  budgetTotal: number;
  clipperCount: number;
  viewsInRange: number;
  earnedInRange: number;
};

function campaignStatus(value: string): CampaignStatus {
  return (CAMPAIGN_STATUSES as readonly string[]).includes(value) ? (value as CampaignStatus) : "ACTIVE";
}

/** Daftar kampanye: budget saat ini, views dan pendapatan pada rentang. */
export async function listCampaignFinance(params: {
  q?: string;
  status?: CampaignStatus;
  sort: CampaignFinanceSort;
  page: number;
  window: AnalyticsWindow;
}): Promise<Paginated<CampaignFinanceRow>> {
  const parts: Prisma.Sql[] = [Prisma.sql`cam.status <> 'DRAFT'`];
  if (params.status) parts.push(Prisma.sql`cam.status = ${params.status}`);
  if (params.q) parts.push(Prisma.sql`cam.title LIKE ${likeTerm(params.q)}`);
  const where = Prisma.join(parts, " AND ");
  const counted = await prisma.$queryRaw<{ n: unknown }[]>`SELECT COUNT(*) AS n FROM Campaign cam WHERE ${where}`;
  const total = Number(counted[0]?.n ?? 0);
  const pg = paginate(params.page, total);
  if (total === 0) return { items: [], total, page: pg.page, pageCount: pg.pageCount };

  const { since, until } = params.window;
  const order = params.sort === "views" ? Prisma.sql`viewsInRange DESC, cam.title ASC` : Prisma.sql`earnedInRange DESC, cam.title ASC`;
  const rows = await prisma.$queryRaw<
    {
      id: string;
      title: string;
      status: string;
      budgetUsed: unknown;
      budgetTotal: unknown;
      clipperCount: unknown;
      viewsInRange: unknown;
      earnedInRange: unknown;
    }[]
  >`
    SELECT cam.id, cam.title, cam.status, cam.usedBudget AS budgetUsed, cam.totalBudget AS budgetTotal,
      (SELECT COUNT(DISTINCT c.clipperId) FROM ClipSubmission c WHERE c.campaignId = cam.id AND c.status <> 'REJECTED') AS clipperCount,
      (SELECT COALESCE(SUM(s.deltaViews), 0) FROM ViewSnapshot s JOIN ClipSubmission c ON c.id = s.submissionId
        WHERE c.campaignId = cam.id AND s.settlementStatus <> 'VOIDED' AND s.observedAt >= ${since} AND s.observedAt < ${until}) AS viewsInRange,
      (SELECT COALESCE(SUM(s.calculatedEarnings), 0) FROM ViewSnapshot s JOIN ClipSubmission c ON c.id = s.submissionId
        WHERE c.campaignId = cam.id AND s.settlementStatus <> 'VOIDED' AND s.observedAt >= ${since} AND s.observedAt < ${until}) AS earnedInRange
    FROM Campaign cam
    WHERE ${where}
    ORDER BY ${order}
    LIMIT ${pg.take} OFFSET ${pg.skip}`;

  return {
    items: rows.map((r) => ({
      id: r.id,
      title: r.title,
      status: campaignStatus(r.status),
      budgetUsed: roundMoney(Number(r.budgetUsed ?? 0)),
      budgetTotal: roundMoney(Number(r.budgetTotal ?? 0)),
      clipperCount: Number(r.clipperCount ?? 0),
      viewsInRange: Number(r.viewsInRange ?? 0),
      earnedInRange: roundMoney(Number(r.earnedInRange ?? 0)),
    })),
    total,
    page: pg.page,
    pageCount: pg.pageCount,
  };
}

export type CampaignClipperRow = {
  id: string;
  name: string;
  viewsInRange: number;
  earnedInRange: number;
  totalEarned: number;
};

/** Clipper yang mengikuti satu kampanye, dengan pendapatan pada rentang dan totalnya. */
export async function listCampaignClippers(params: {
  campaignId: string;
  page: number;
  window: AnalyticsWindow;
}): Promise<Paginated<CampaignClipperRow> & { viewsInRange: number; earnedInRange: number }> {
  const { campaignId } = params;
  const counted = await prisma.$queryRaw<{ n: unknown }[]>`
    SELECT COUNT(*) AS n FROM User u
    WHERE u.role = 'CLIPPER' AND EXISTS (
      SELECT 1 FROM ClipSubmission c WHERE c.clipperId = u.id AND c.campaignId = ${campaignId} AND c.status <> 'REJECTED'
    )`;
  const total = Number(counted[0]?.n ?? 0);
  const pg = paginate(params.page, total);
  const { since, until } = params.window;
  const summed = await prisma.$queryRaw<{ v: unknown; e: unknown }[]>`
    SELECT COALESCE(SUM(s.deltaViews), 0) AS v, COALESCE(SUM(s.calculatedEarnings), 0) AS e
    FROM ViewSnapshot s JOIN ClipSubmission c ON c.id = s.submissionId
    WHERE c.campaignId = ${campaignId} AND s.settlementStatus <> 'VOIDED'
      AND s.observedAt >= ${since} AND s.observedAt < ${until}`;
  const viewsInRange = Number(summed[0]?.v ?? 0);
  const earnedInRange = roundMoney(Number(summed[0]?.e ?? 0));
  if (total === 0) return { items: [], total, page: pg.page, pageCount: pg.pageCount, viewsInRange, earnedInRange };

  const rows = await prisma.$queryRaw<{ id: string; name: string; viewsInRange: unknown; earnedInRange: unknown; totalEarned: unknown }[]>`
    SELECT u.id, u.name,
      (SELECT COALESCE(SUM(c.totalEarned), 0) FROM ClipSubmission c
        WHERE c.clipperId = u.id AND c.campaignId = ${campaignId} AND c.status IN (${Prisma.join(PAID)})) AS totalEarned,
      (SELECT COALESCE(SUM(s.deltaViews), 0) FROM ViewSnapshot s JOIN ClipSubmission c ON c.id = s.submissionId
        WHERE c.clipperId = u.id AND c.campaignId = ${campaignId} AND s.settlementStatus <> 'VOIDED'
          AND s.observedAt >= ${since} AND s.observedAt < ${until}) AS viewsInRange,
      (SELECT COALESCE(SUM(s.calculatedEarnings), 0) FROM ViewSnapshot s JOIN ClipSubmission c ON c.id = s.submissionId
        WHERE c.clipperId = u.id AND c.campaignId = ${campaignId} AND s.settlementStatus <> 'VOIDED'
          AND s.observedAt >= ${since} AND s.observedAt < ${until}) AS earnedInRange
    FROM User u
    WHERE u.role = 'CLIPPER' AND EXISTS (
      SELECT 1 FROM ClipSubmission c WHERE c.clipperId = u.id AND c.campaignId = ${campaignId} AND c.status <> 'REJECTED'
    )
    ORDER BY earnedInRange DESC, u.name ASC
    LIMIT ${pg.take} OFFSET ${pg.skip}`;

  return {
    items: rows.map((r) => ({
      id: r.id,
      name: r.name,
      viewsInRange: Number(r.viewsInRange ?? 0),
      earnedInRange: roundMoney(Number(r.earnedInRange ?? 0)),
      totalEarned: roundMoney(Number(r.totalEarned ?? 0)),
    })),
    total,
    page: pg.page,
    pageCount: pg.pageCount,
    viewsInRange,
    earnedInRange,
  };
}
