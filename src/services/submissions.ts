import "server-only";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { isUniqueViolation, ServiceError } from "@/lib/errors";
import { paginate, type Paginated } from "@/lib/pagination";
import { ESTIMATE_READING_STATUSES, PLATFORM_LABELS, type Platform, type ReadingFlag, type SubmissionStatus } from "@/lib/constants";
import { computeViewEarnings, roundMoney } from "@/lib/finance";
import { assessReading } from "@/lib/viewReview";
import type { SubmissionCreateInput } from "@/lib/validations/submission";
import { getEarningsBySubmission } from "@/services/earnings";
import { parseVideoUrl } from "@/services/scraper/parseVideoUrl";
import { resolveTikTokShortUrl } from "@/services/scraper/resolveTikTokShortUrl";

/** Maksimal setoran yang menunggu review per clipper per kampanye (anti spam). */
const MAX_PENDING_PER_CAMPAIGN = 20;

export async function createSubmission(clipperId: string, input: SubmissionCreateInput) {
  const now = new Date();
  const [campaign, account] = await Promise.all([
    prisma.campaign.findUnique({ where: { id: input.campaignId }, include: { platformRates: true } }),
    prisma.socialAccount.findFirst({ where: { id: input.socialAccountId, userId: clipperId } }),
  ]);

  if (!campaign) throw new ServiceError("Kampanye tidak ditemukan", 404);
  if (campaign.status !== "ACTIVE" || (campaign.endDate && campaign.endDate <= now)) {
    throw new ServiceError("Kampanye ini sedang tidak menerima setoran");
  }
  if (!account) throw new ServiceError("Akun sosial media tidak ditemukan", 404);
  if (account.status !== "VERIFIED") throw new ServiceError("Akun sosial media belum terverifikasi");

  const platform = account.platform as Platform;
  const rate = campaign.platformRates.find((r) => r.platform === platform && r.isEnabled);
  if (!rate) throw new ServiceError(`Kampanye ini tidak menerima ${PLATFORM_LABELS[platform]}`);

  const parsed = parseVideoUrl(platform, input.videoUrl)
    ?? (platform === "TIKTOK" ? await resolveTikTokShortUrl(input.videoUrl) : null);
  if (!parsed) {
    throw new ServiceError(`Link bukan video ${PLATFORM_LABELS[platform]} yang valid.`);
  }

  if (platform === "TIKTOK") {
    const owner = new URL(parsed.normalizedUrl).pathname.split("/")[1]?.replace(/^@/, "").toLowerCase();
    if (owner !== account.username.toLowerCase()) {
      throw new ServiceError(`Video ini bukan milik akun @${account.username}`);
    }
  }

  const duplicate = await prisma.clipSubmission.findFirst({
    where: {
      OR: [{ videoUrl: parsed.normalizedUrl }, { platform, videoPlatformId: parsed.videoPlatformId }],
    },
    select: { id: true },
  });
  if (duplicate) throw new ServiceError("Video ini sudah pernah disetor");

  const pending = await prisma.clipSubmission.count({
    where: { clipperId, campaignId: campaign.id, status: "PENDING_REVIEW" },
  });
  if (pending >= MAX_PENDING_PER_CAMPAIGN) {
    throw new ServiceError("Terlalu banyak setoran menunggu review di kampanye ini. Tunggu review admin dulu.");
  }

  try {
    return await prisma.clipSubmission.create({
      data: {
        campaignId: campaign.id,
        clipperId,
        socialAccountId: account.id,
        platform,
        videoUrl: parsed.normalizedUrl,
        videoPlatformId: parsed.videoPlatformId,
        status: "PENDING_REVIEW",
      },
    });
  } catch (err) {
    if (isUniqueViolation(err)) throw new ServiceError("Video ini sudah pernah disetor");
    throw err;
  }
}

/**
 * Clipper menarik setoran sendiri selama belum direview (misalnya salah tempel link).
 * Setoran yang sudah disetujui atau ditolak tidak bisa dihapus karena sudah jadi catatan keuangan.
 */
export async function withdrawSubmission(clipperId: string, id: string): Promise<void> {
  const res = await prisma.clipSubmission.deleteMany({ where: { id, clipperId, status: "PENDING_REVIEW" } });
  if (res.count > 0) return;
  const existing = await prisma.clipSubmission.findFirst({ where: { id, clipperId }, select: { status: true } });
  if (!existing) throw new ServiceError("Setoran tidak ditemukan", 404);
  throw new ServiceError("Hanya setoran yang menunggu review yang bisa ditarik");
}

export async function reviewSubmission(
  id: string,
  decision: { action: "APPROVE" } | { action: "REJECT"; rejectionReason: string },
) {
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM ClipSubmission WHERE id = ${id} FOR UPDATE`;
    const sub = await tx.clipSubmission.findUnique({
      where: { id },
      include: {
        clipper: { select: { name: true, email: true } },
        campaign: { select: { title: true, status: true } },
      },
    });
    if (!sub) throw new ServiceError("Setoran tidak ditemukan", 404);
    if (sub.status !== "PENDING_REVIEW") throw new ServiceError("Setoran ini sudah direview");

    const updated = await tx.clipSubmission.update({
      where: { id },
      data:
        decision.action === "APPROVE"
          ? { status: "APPROVED", rejectionReason: null, publishedAt: sub.publishedAt ?? new Date() }
          : { status: "REJECTED", rejectionReason: decision.rejectionReason },
    });
    return { ...updated, clipper: sub.clipper, campaign: sub.campaign };
  });
}

export type RevokeSubmissionResult = {
  id: string;
  videoUrl: string;
  rejectionReason: string;
  voidedSnapshots: number;
  voidedViews: number;
  voidedEarnings: number;
  clipper: { name: string; email: string };
  campaign: { id: string; title: string };
};

/**
 * Anti-fraud sebelum tutup buku: cabut/tolak video yang sudah APPROVED (misalnya video dihapus atau melanggar aturan).
 * - Semua ViewSnapshot berstatus UNSETTLED (periode berjalan) diubah menjadi VOIDED (hangus) dan budget kampanye dikembalikan.
 * - Semua ViewReading PENDING/HELD ikut di-expire agar tidak bisa disetujui.
 * - Snapshot SETTLED/INSTANT dan WalletLedger periode sebelumnya TIDAK disentuh (tetap utuh).
 */
export async function revokeApprovedSubmission(
  id: string,
  reason: string,
  now = new Date(),
): Promise<RevokeSubmissionResult> {
  const cleanReason = reason.trim();
  if (cleanReason.length < 3) throw new ServiceError("Isi alasan pencabutan minimal 3 karakter");

  return prisma.$transaction(async (tx) => {
    const ref = await tx.clipSubmission.findUnique({ where: { id }, select: { id: true, campaignId: true } });
    if (!ref) throw new ServiceError("Setoran tidak ditemukan", 404);

    // Urutan lock tetap (Campaign lalu ClipSubmission) sama seperti applyViewUpdateTx untuk menghindari deadlock.
    await tx.$queryRaw`SELECT id FROM Campaign WHERE id = ${ref.campaignId} FOR UPDATE`;
    await tx.$queryRaw`SELECT id FROM ClipSubmission WHERE id = ${id} FOR UPDATE`;

    const sub = await tx.clipSubmission.findUniqueOrThrow({
      where: { id },
      include: {
        clipper: { select: { name: true, email: true } },
        campaign: { select: { id: true, title: true, usedBudget: true } },
      },
    });
    if (sub.status !== "APPROVED" && sub.status !== "CUTOFF_REACHED") {
      throw new ServiceError("Hanya setoran yang sudah disetujui yang bisa dicabut");
    }

    await tx.viewReading.updateMany({
      where: { submissionId: id, status: { in: ["PENDING", "HELD"] } },
      data: { status: "EXPIRED", reviewedAt: now, reviewNote: `Dibatalkan karena setoran dicabut: ${cleanReason}` },
    });

    const unsettled = await tx.viewSnapshot.findMany({
      where: { submissionId: id, settlementStatus: "UNSETTLED" },
      select: { id: true, deltaViews: true, calculatedEarnings: true },
    });

    const voidedViews = unsettled.reduce((acc, s) => acc + s.deltaViews, 0);
    const voidedCents = unsettled.reduce((acc, s) => acc + Math.round(Number(s.calculatedEarnings) * 100), 0);
    const voidedEarnings = roundMoney(voidedCents / 100);

    if (unsettled.length > 0) {
      await tx.viewSnapshot.updateMany({
        where: { id: { in: unsettled.map((s) => s.id) } },
        data: { settlementStatus: "VOIDED", voidedAt: now, voidReason: cleanReason },
      });
    }

    await tx.clipSubmission.update({
      where: { id },
      data: {
        status: "REJECTED",
        rejectionReason: cleanReason,
        paidViews: Math.max(0, sub.paidViews - voidedViews),
        totalEarned: roundMoney(Math.max(0, Number(sub.totalEarned) - voidedEarnings)),
      },
    });

    if (voidedEarnings > 0) {
      const refundedBudget = roundMoney(Math.max(0, Number(sub.campaign.usedBudget) - voidedEarnings));
      await tx.campaign.update({
        where: { id: sub.campaign.id },
        data: { usedBudget: refundedBudget },
      });
    }

    return {
      id: sub.id,
      videoUrl: sub.videoUrl,
      rejectionReason: cleanReason,
      voidedSnapshots: unsettled.length,
      voidedViews,
      voidedEarnings,
      clipper: sub.clipper,
      campaign: { id: sub.campaign.id, title: sub.campaign.title },
    };
  });
}

/**
 * Perkiraan pendapatan untuk setoran yang masih PENDING_REVIEW, dari views saat disetor.
 * Hanya tampilan: tidak mencatat apa pun dan tidak mengubah saldo. Rumusnya sama dengan jalur pencatatan
 * (computeViewEarnings), jadi angka ini sama dengan yang dicatat saat sinkronisasi setelah disetujui.
 * Mengembalikan Map id setoran -> perkiraan (Rp). Setoran tanpa data views atau tanpa rate aktif tidak masuk.
 */
export async function previewEarningsFor(
  items: Array<{ id: string; status: string; platform: string; campaignId: string; previewViews: number | null }>,
): Promise<Map<string, number>> {
  const full = await previewFor(items);
  return new Map([...full].map(([id, v]) => [id, v.earnings]));
}

export type SubmissionPreview = { earnings: number; flags: ReadingFlag[] };

/** Seperti previewEarningsFor, ditambah tanda peringatan yang sama dengan antrean Verifikasi views (viewReview). */
export async function previewFor(
  items: Array<{ id: string; status: string; platform: string; campaignId: string; previewViews: number | null }>,
): Promise<Map<string, SubmissionPreview>> {
  const pending = items.filter((i) => i.status === "PENDING_REVIEW" && i.previewViews !== null);
  const result = new Map<string, SubmissionPreview>();
  if (pending.length === 0) return result;

  const campaignIds = [...new Set(pending.map((i) => i.campaignId))];
  const [campaigns, rates] = await Promise.all([
    prisma.campaign.findMany({
      where: { id: { in: campaignIds } },
      select: {
        id: true,
        status: true,
        minViewsThreshold: true,
        maxEarnPerVideo: true,
        maxViewsPerVideo: true,
        totalBudget: true,
        usedBudget: true,
      },
    }),
    prisma.campaignPlatformRate.findMany({
      where: { campaignId: { in: campaignIds } },
      select: { campaignId: true, platform: true, cpmRate: true, isEnabled: true },
    }),
  ]);
  const campaignById = new Map(campaigns.map((c) => [c.id, c]));
  const rateByKey = new Map(rates.map((r) => [`${r.campaignId}:${r.platform}`, r]));

  for (const item of pending) {
    const campaign = campaignById.get(item.campaignId);
    const rate = rateByKey.get(`${item.campaignId}:${item.platform}`);
    if (!campaign || !rate || !rate.isEnabled || item.previewViews === null) continue;

    const estimate = computeViewEarnings({
      latestViews: item.previewViews,
      paidViews: 0,
      earnedSoFar: 0,
      cpmRate: Number(rate.cpmRate),
      minViewsThreshold: campaign.minViewsThreshold,
      maxEarnPerVideo: campaign.maxEarnPerVideo === null ? null : Number(campaign.maxEarnPerVideo),
      maxViewsPerVideo: campaign.maxViewsPerVideo,
      campaignTotalBudget: Number(campaign.totalBudget),
      campaignUsedBudget: Number(campaign.usedBudget),
      campaignActive: campaign.status === "ACTIVE",
    });
    const { flags } = assessReading({
      previousViews: 0,
      latestViews: item.previewViews,
      paidViews: 0,
      deltaViews: estimate.paidDelta,
      rawEarnings: estimate.raw,
      earnings: estimate.earnings,
      campaignTotalBudget: Number(campaign.totalBudget),
      campaignUsedBudget: Number(campaign.usedBudget),
    });
    result.set(item.id, { earnings: estimate.earnings, flags });
  }
  return result;
}

const adminInclude = {
  clipper: { select: { id: true, name: true, email: true } },
  campaign: { select: { id: true, title: true } },
  socialAccount: { select: { username: true, profileUrl: true } },
} satisfies Prisma.ClipSubmissionInclude;

export type AdminSubmissionRow = Prisma.ClipSubmissionGetPayload<{ include: typeof adminInclude }>;

/** Tarif dan aturan kampanye yang dipakai menghitung pendapatan satu setoran. */
export type SubmissionRateInfo = {
  cpmRate: number;
  minViews: number;
  maxEarn: number | null;
  maxViews: number | null;
};

export type AdminSubmissionRowWithEstimate = AdminSubmissionRow & {
  previewEarnings: number | null;
  previewFlags: ReadingFlag[];
  rateInfo: SubmissionRateInfo | null;
  unsettledViews: number;
  unsettledEarnings: number;
};

/** Tarif per 1.000 views, minimum views, dan batas per video untuk tiap setoran (sumber sama dengan perhitungan). */
async function rateInfoFor(
  items: Array<{ id: string; platform: string; campaignId: string }>,
): Promise<Map<string, SubmissionRateInfo>> {
  const result = new Map<string, SubmissionRateInfo>();
  if (items.length === 0) return result;
  const campaignIds = [...new Set(items.map((i) => i.campaignId))];
  const [campaigns, rates] = await Promise.all([
    prisma.campaign.findMany({
      where: { id: { in: campaignIds } },
      select: { id: true, minViewsThreshold: true, maxEarnPerVideo: true, maxViewsPerVideo: true },
    }),
    prisma.campaignPlatformRate.findMany({
      where: { campaignId: { in: campaignIds } },
      select: { campaignId: true, platform: true, cpmRate: true },
    }),
  ]);
  const campaignById = new Map(campaigns.map((c) => [c.id, c]));
  const rateByKey = new Map(rates.map((r) => [`${r.campaignId}:${r.platform}`, r]));
  for (const item of items) {
    const campaign = campaignById.get(item.campaignId);
    const rate = rateByKey.get(`${item.campaignId}:${item.platform}`);
    if (!campaign || !rate) continue;
    result.set(item.id, {
      cpmRate: Number(rate.cpmRate),
      minViews: campaign.minViewsThreshold,
      maxEarn: campaign.maxEarnPerVideo === null ? null : Number(campaign.maxEarnPerVideo),
      maxViews: campaign.maxViewsPerVideo,
    });
  }
  return result;
}

export async function listSubmissionsAdmin(params: {
  status?: SubmissionStatus;
  campaignId?: string;
  q?: string;
  page: number;
  orderBy?: "oldest" | "newest" | "views" | "stale";
}): Promise<Paginated<AdminSubmissionRowWithEstimate>> {
  const where: Prisma.ClipSubmissionWhereInput = {
    ...(params.status ? { status: params.status } : {}),
    ...(params.campaignId ? { campaignId: params.campaignId } : {}),
    ...(params.q
      ? {
          OR: [
            { videoUrl: { contains: params.q } },
            { clipper: { email: { contains: params.q } } },
            { clipper: { name: { contains: params.q } } },
            { socialAccount: { username: { contains: params.q } } },
          ],
        }
      : {}),
  };
  const orderBy: Prisma.ClipSubmissionOrderByWithRelationInput[] =
    params.orderBy === "views"
      ? [{ currentViews: "desc" }]
      : params.orderBy === "stale"
        ? [{ lastScrapedAt: { sort: "asc", nulls: "first" } }, { createdAt: "asc" }]
        : [{ createdAt: params.orderBy === "oldest" ? "asc" : "desc" }];

  const total = await prisma.clipSubmission.count({ where });
  const pg = paginate(params.page, total);
  const rows = await prisma.clipSubmission.findMany({
    where,
    orderBy,
    skip: pg.skip,
    take: pg.take,
    include: adminInclude,
  });
  const [previews, rateInfos, unsettledRows] = await Promise.all([
    previewFor(rows),
    rateInfoFor(rows),
    rows.length > 0
      ? prisma.viewSnapshot.groupBy({
          by: ["submissionId"],
          where: { submissionId: { in: rows.map((r) => r.id) }, settlementStatus: "UNSETTLED" },
          _sum: { deltaViews: true, calculatedEarnings: true },
        })
      : [],
  ]);
  const unsettledBySub = new Map(
    unsettledRows.map((u) => [
      u.submissionId,
      { views: u._sum.deltaViews ?? 0, earnings: Number(u._sum.calculatedEarnings ?? 0) },
    ]),
  );
  const items = rows.map((r) => ({
    ...r,
    previewEarnings: previews.get(r.id)?.earnings ?? null,
    previewFlags: previews.get(r.id)?.flags ?? [],
    rateInfo: rateInfos.get(r.id) ?? null,
    unsettledViews: unsettledBySub.get(r.id)?.views ?? 0,
    unsettledEarnings: unsettledBySub.get(r.id)?.earnings ?? 0,
  }));
  return { items, total, page: pg.page, pageCount: pg.pageCount };
}

const clipperInclude = {
  campaign: { select: { id: true, title: true, minViewsThreshold: true, status: true, endDate: true } },
  socialAccount: { select: { username: true } },
} satisfies Prisma.ClipSubmissionInclude;

export type ClipperSubmissionRow = Prisma.ClipSubmissionGetPayload<{ include: typeof clipperInclude }>;

export type PendingReadingInfo = { latestViews: number; estimatedEarnings: number };

/**
 * Pembacaan views yang masih menunggu verifikasi admin, per setoran (yang terbaru).
 * Dipakai agar clipper melihat "X views, menunggu verifikasi (perkiraan Rp Y)" secara transparan.
 */
export async function pendingReadingsFor(submissionIds: string[]): Promise<Map<string, PendingReadingInfo>> {
  const map = new Map<string, PendingReadingInfo>();
  if (submissionIds.length === 0) return map;
  const rows = await prisma.viewReading.findMany({
    where: { submissionId: { in: submissionIds }, status: { in: [...ESTIMATE_READING_STATUSES] } },
    orderBy: { createdAt: "desc" },
    select: { submissionId: true, latestViews: true, estimatedEarnings: true },
  });
  for (const r of rows) {
    if (!map.has(r.submissionId)) {
      map.set(r.submissionId, { latestViews: r.latestViews, estimatedEarnings: Number(r.estimatedEarnings) });
    }
  }
  return map;
}

export type ClipperSubmissionRowWithEstimate = ClipperSubmissionRow & {
  previewEarnings: number | null;
  pendingReading: PendingReadingInfo | null;
  /** Tarif per 1.000 views untuk platform setoran ini (null jika kampanye tidak punya tarif platform tsb). */
  cpmRate: number | null;
  /** Pendapatan yang sudah dihitung tapi belum masuk saldo (menunggu tutup buku). */
  unsettledEarnings: number;
  /** Pendapatan yang sudah masuk saldo (tutup buku selesai atau langsung cair). */
  settledEarnings: number;
};

export async function listSubmissionsClipper(
  clipperId: string,
  params: { status?: SubmissionStatus; campaignId?: string; page: number },
): Promise<Paginated<ClipperSubmissionRowWithEstimate>> {
  const where: Prisma.ClipSubmissionWhereInput = {
    clipperId,
    ...(params.status ? { status: params.status } : {}),
    ...(params.campaignId ? { campaignId: params.campaignId } : {}),
  };
  const total = await prisma.clipSubmission.count({ where });
  const pg = paginate(params.page, total);
  const rows = await prisma.clipSubmission.findMany({
    where,
    orderBy: { createdAt: "desc" },
    skip: pg.skip,
    take: pg.take,
    include: clipperInclude,
  });
  const estimates = await previewEarningsFor(rows);
  const pending = await pendingReadingsFor(rows.map((r) => r.id));
  const rateInfos = await rateInfoFor(rows);
  const earnings = await getEarningsBySubmission(rows.map((r) => r.id));
  const items = rows.map((r) => ({
    ...r,
    previewEarnings: estimates.get(r.id) ?? null,
    pendingReading: pending.get(r.id) ?? null,
    cpmRate: rateInfos.get(r.id)?.cpmRate ?? null,
    unsettledEarnings: earnings.get(r.id)?.unsettled ?? 0,
    settledEarnings: earnings.get(r.id)?.settled ?? 0,
  }));
  return { items, total, page: pg.page, pageCount: pg.pageCount };
}

export async function countSubmissionsByStatus(where: Prisma.ClipSubmissionWhereInput = {}) {
  const rows = await prisma.clipSubmission.groupBy({ by: ["status"], where, _count: { _all: true } });
  return Object.fromEntries(rows.map((r) => [r.status, r._count._all])) as Partial<Record<SubmissionStatus, number>>;
}

export async function listRecentSnapshots(limit = 15) {
  return prisma.viewSnapshot.findMany({
    orderBy: { createdAt: "desc" },
    take: limit,
    include: {
      submission: {
        select: {
          id: true,
          platform: true,
          videoUrl: true,
          clipper: { select: { name: true } },
          campaign: { select: { title: true } },
        },
      },
    },
  });
}

export async function listRecentScrapeLogs(limit = 15) {
  return prisma.scrapeLog.findMany({ orderBy: { createdAt: "desc" }, take: limit });
}

export type MonitoredVideo = {
  id: string;
  platform: Platform;
  videoUrl: string;
  campaign: { id: string; title: string };
  username: string;
  currentViews: number;
  paidViews: number;
  /** Tarif per 1.000 views untuk platform video ini. */
  cpmRate: number | null;
  /** Sudah tercatat, belum masuk saldo (menunggu tutup buku). */
  unsettledEarnings: number;
  /** Sudah masuk saldo clipper (langsung atau lewat tutup buku yang sudah selesai). */
  settledEarnings: number;
  /** Pembacaan views yang masih menunggu ditinjau admin (hanya perkiraan). */
  waiting: PendingReadingInfo | null;
  lastScrapedAt: Date | null;
};

export type MonitoredClipper = {
  clipperId: string;
  name: string;
  email: string;
  videos: MonitoredVideo[];
  totals: {
    videoCount: number;
    views: number;
    unsettledEarnings: number;
    settledEarnings: number;
    waitingEarnings: number;
    lastScrapedAt: Date | null;
  };
};

/**
 * Ringkasan video yang dipantau, dikelompokkan per clipper (yang terbaru menyetor di atas).
 * Satu sumber angka: views dari ClipSubmission, uang dari ViewSnapshot per status tutup buku,
 * dan estimasi dari ViewReading yang masih menunggu. Hanya tampilan, tidak mengubah data.
 */
export async function listMonitoredByClipper(params: { q?: string; page: number }): Promise<Paginated<MonitoredClipper>> {
  const where: Prisma.ClipSubmissionWhereInput = {
    status: "APPROVED",
    campaign: { status: "ACTIVE" },
    ...(params.q
      ? {
          OR: [
            { videoUrl: { contains: params.q } },
            { clipper: { email: { contains: params.q } } },
            { clipper: { name: { contains: params.q } } },
            { socialAccount: { username: { contains: params.q } } },
          ],
        }
      : {}),
  };

  const grouped = await prisma.clipSubmission.groupBy({
    by: ["clipperId"],
    where,
    _max: { createdAt: true },
    orderBy: { _max: { createdAt: "desc" } },
  });
  const pg = paginate(params.page, grouped.length);
  const clipperIds = grouped.slice(pg.skip, pg.skip + pg.take).map((g) => g.clipperId);
  if (clipperIds.length === 0) return { items: [], total: grouped.length, page: pg.page, pageCount: pg.pageCount };

  const rows = await prisma.clipSubmission.findMany({
    where: { ...where, clipperId: { in: clipperIds } },
    orderBy: { createdAt: "desc" },
    include: adminInclude,
  });
  const ids = rows.map((r) => r.id);
  const [rateInfos, waiting, money] = await Promise.all([
    rateInfoFor(rows),
    pendingReadingsFor(ids),
    getEarningsBySubmission(ids),
  ]);

  const byClipper = new Map<string, MonitoredClipper>();
  for (const r of rows) {
    const video: MonitoredVideo = {
      id: r.id,
      platform: r.platform as Platform,
      videoUrl: r.videoUrl,
      campaign: r.campaign,
      username: r.socialAccount.username,
      currentViews: r.currentViews,
      paidViews: r.paidViews,
      cpmRate: rateInfos.get(r.id)?.cpmRate ?? null,
      unsettledEarnings: roundMoney(money.get(r.id)?.unsettled ?? 0),
      settledEarnings: roundMoney(money.get(r.id)?.settled ?? 0),
      waiting: waiting.get(r.id) ?? null,
      lastScrapedAt: r.lastScrapedAt,
    };
    let entry = byClipper.get(r.clipperId);
    if (!entry) {
      entry = {
        clipperId: r.clipperId,
        name: r.clipper.name,
        email: r.clipper.email,
        videos: [],
        totals: { videoCount: 0, views: 0, unsettledEarnings: 0, settledEarnings: 0, waitingEarnings: 0, lastScrapedAt: null },
      };
      byClipper.set(r.clipperId, entry);
    }
    entry.videos.push(video);
    const t = entry.totals;
    t.videoCount += 1;
    t.views += video.currentViews;
    t.unsettledEarnings = roundMoney(t.unsettledEarnings + video.unsettledEarnings);
    t.settledEarnings = roundMoney(t.settledEarnings + video.settledEarnings);
    t.waitingEarnings = roundMoney(t.waitingEarnings + (video.waiting?.estimatedEarnings ?? 0));
    if (video.lastScrapedAt && (!t.lastScrapedAt || video.lastScrapedAt > t.lastScrapedAt)) t.lastScrapedAt = video.lastScrapedAt;
  }

  const items = clipperIds.map((id) => byClipper.get(id)).filter((c): c is MonitoredClipper => Boolean(c));
  return { items, total: grouped.length, page: pg.page, pageCount: pg.pageCount };
}
