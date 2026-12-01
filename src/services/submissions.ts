import "server-only";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { isUniqueViolation, ServiceError } from "@/lib/errors";
import { paginate, type Paginated } from "@/lib/pagination";
import { PLATFORM_LABELS, type Platform, type SubmissionStatus } from "@/lib/constants";
import { computeViewEarnings } from "@/lib/finance";
import type { SubmissionCreateInput } from "@/lib/validations/submission";
import { parseVideoUrl } from "@/services/scraper/parseVideoUrl";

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

  const parsed = parseVideoUrl(platform, input.videoUrl);
  if (!parsed) {
    throw new ServiceError(
      `Link bukan video ${PLATFORM_LABELS[platform]} yang valid. Gunakan link lengkap (bukan link pendek).`,
    );
  }

  if (platform === "TIKTOK") {
    const owner = new URL(parsed.normalizedUrl).pathname.split("/")[1]?.replace(/^@/, "").toLowerCase();
    if (owner !== account.username.toLowerCase()) {
      throw new ServiceError(`Video ini bukan milik akun @${account.username}`);
    }
  }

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

/**
 * Perkiraan pendapatan untuk setoran yang masih PENDING_REVIEW, dari views saat disetor.
 * Hanya tampilan: tidak mencatat apa pun dan tidak mengubah saldo. Rumusnya sama dengan jalur pencatatan
 * (computeViewEarnings), jadi angka ini sama dengan yang dicatat saat sinkronisasi setelah disetujui.
 * Mengembalikan Map id setoran -> perkiraan (Rp). Setoran tanpa data views atau tanpa rate aktif tidak masuk.
 */
export async function previewEarningsFor(
  items: Array<{ id: string; status: string; platform: string; campaignId: string; previewViews: number | null }>,
): Promise<Map<string, number>> {
  const pending = items.filter((i) => i.status === "PENDING_REVIEW" && i.previewViews !== null);
  const result = new Map<string, number>();
  if (pending.length === 0) return result;

  const campaignIds = [...new Set(pending.map((i) => i.campaignId))];
  const [campaigns, rates] = await Promise.all([
    prisma.campaign.findMany({
      where: { id: { in: campaignIds } },
      select: { id: true, status: true, minViewsThreshold: true, maxEarnPerVideo: true, totalBudget: true, usedBudget: true },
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

    const { earnings } = computeViewEarnings({
      latestViews: item.previewViews,
      paidViews: 0,
      earnedSoFar: 0,
      cpmRate: Number(rate.cpmRate),
      minViewsThreshold: campaign.minViewsThreshold,
      maxEarnPerVideo: campaign.maxEarnPerVideo === null ? null : Number(campaign.maxEarnPerVideo),
      campaignTotalBudget: Number(campaign.totalBudget),
      campaignUsedBudget: Number(campaign.usedBudget),
      campaignActive: campaign.status === "ACTIVE",
    });
    result.set(item.id, earnings);
  }
  return result;
}

const adminInclude = {
  clipper: { select: { id: true, name: true, email: true } },
  campaign: { select: { id: true, title: true } },
  socialAccount: { select: { username: true, profileUrl: true } },
} satisfies Prisma.ClipSubmissionInclude;

export type AdminSubmissionRow = Prisma.ClipSubmissionGetPayload<{ include: typeof adminInclude }>;

export type AdminSubmissionRowWithEstimate = AdminSubmissionRow & { previewEarnings: number | null };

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
  const estimates = await previewEarningsFor(rows);
  const items = rows.map((r) => ({ ...r, previewEarnings: estimates.get(r.id) ?? null }));
  return { items, total, page: pg.page, pageCount: pg.pageCount };
}

const clipperInclude = {
  campaign: { select: { id: true, title: true, minViewsThreshold: true } },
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
    where: { submissionId: { in: submissionIds }, status: "PENDING" },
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
  const items = rows.map((r) => ({
    ...r,
    previewEarnings: estimates.get(r.id) ?? null,
    pendingReading: pending.get(r.id) ?? null,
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
