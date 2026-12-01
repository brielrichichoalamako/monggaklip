import "server-only";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { paginate, type Paginated } from "@/lib/pagination";
import { ServiceError } from "@/lib/errors";
import { computeViewEarnings } from "@/lib/finance";
import { assessReading, serializeFlags } from "@/lib/viewReview";
import { AUTO_APPLY_SAFE_READINGS, type Platform, type ReadingRecommendation } from "@/lib/constants";
import { applyViewUpdate, applyViewUpdateTx } from "@/services/viewUpdate";

/**
 * Antrean persetujuan views hasil scraper.
 *
 * Aturan:
 * - Views tidak berubah atau turun: tidak ada yang dicatat.
 * - Pendapatan nol (di bawah ambang minimum, budget habis): langsung dicatat, tidak ada uang yang bergerak.
 * - Ada pendapatan dan tidak janggal ("Aman disetujui"): langsung dicatat lewat applyViewUpdate.
 * - Ada pendapatan dan janggal ("Periksa dulu"): masuk antrean ViewReading. Saldo, ledger, dan budget baru
 *   berubah saat admin menyetujui.
 */

export type RecordOutcome =
  | { kind: "UNCHANGED"; note?: string }
  | { kind: "APPLIED"; earnings?: number }
  | { kind: "QUEUED"; earnings: number; recommendation: ReadingRecommendation };

export async function recordScrapedReading(submissionId: string, rawViews: number): Promise<RecordOutcome> {
  const latestViews = Math.max(0, Math.floor(rawViews));

  const sub = await prisma.clipSubmission.findUnique({ where: { id: submissionId }, include: { campaign: true } });
  if (!sub) throw new ServiceError("Submission tidak ditemukan", 404);
  if (sub.status !== "APPROVED") throw new ServiceError("Views hanya bisa dicatat untuk submission yang sudah disetujui");

  const platform = sub.platform as Platform;
  const rate = await prisma.campaignPlatformRate.findUnique({
    where: { campaignId_platform: { campaignId: sub.campaignId, platform } },
  });
  if (!rate || !rate.isEnabled) throw new ServiceError("Platform tidak aktif untuk kampanye ini");

  if (latestViews < sub.currentViews) {
    return { kind: "UNCHANGED", note: `Views turun (${sub.currentViews} menjadi ${latestViews}), pembacaan diabaikan` };
  }
  if (latestViews === sub.currentViews) return { kind: "UNCHANGED" };

  const campaign = sub.campaign;
  const cpm = Number(rate.cpmRate);
  const estimate = computeViewEarnings({
    latestViews,
    paidViews: sub.paidViews,
    earnedSoFar: Number(sub.totalEarned),
    cpmRate: cpm,
    minViewsThreshold: campaign.minViewsThreshold,
    maxEarnPerVideo: campaign.maxEarnPerVideo === null ? null : Number(campaign.maxEarnPerVideo),
    maxViewsPerVideo: campaign.maxViewsPerVideo,
    campaignTotalBudget: Number(campaign.totalBudget),
    campaignUsedBudget: Number(campaign.usedBudget),
    campaignActive: campaign.status === "ACTIVE",
  });

  if (estimate.earnings <= 0) {
    await applyViewUpdate({ submissionId, latestViews, source: "AUTO_SCRAPER" });
    return { kind: "APPLIED" };
  }

  const assessment = assessReading({
    previousViews: sub.currentViews,
    latestViews,
    paidViews: sub.paidViews,
    deltaViews: estimate.paidDelta,
    rawEarnings: estimate.raw,
    earnings: estimate.earnings,
    campaignTotalBudget: Number(campaign.totalBudget),
    campaignUsedBudget: Number(campaign.usedBudget),
  });

  // Pembacaan wajar langsung dicatat, tanpa antre. Hanya yang janggal menunggu tinjauan admin.
  if (AUTO_APPLY_SAFE_READINGS && assessment.recommendation === "APPROVE") {
    await applyViewUpdate({ submissionId, latestViews, source: "AUTO_SCRAPER" });
    // Pembacaan lama yang masih menunggu sudah tidak relevan: angka terbaru sudah dicatat.
    await prisma.viewReading.updateMany({
      where: { submissionId, status: "PENDING" },
      data: { status: "EXPIRED", reviewedAt: new Date(), reviewNote: "Digantikan pengecekan terbaru yang langsung dicatat" },
    });
    return { kind: "APPLIED", earnings: estimate.earnings };
  }

  const data = {
    latestViews,
    previousViews: sub.currentViews,
    deltaViews: estimate.paidDelta,
    estimatedEarnings: estimate.earnings,
    cpmApplied: cpm,
    flags: serializeFlags(assessment.flags),
    recommendation: assessment.recommendation,
    source: "AUTO_SCRAPER",
  };

  // Satu pembacaan menunggu per video: pembacaan baru menggantikan yang lama.
  const existing = await prisma.viewReading.findFirst({
    where: { submissionId, status: "PENDING" },
    orderBy: { createdAt: "desc" },
    select: { id: true },
  });
  if (existing) await prisma.viewReading.update({ where: { id: existing.id }, data });
  else await prisma.viewReading.create({ data: { ...data, submissionId } });

  return { kind: "QUEUED", earnings: estimate.earnings, recommendation: assessment.recommendation };
}

export type ApproveSummary = {
  approved: number;
  expired: number;
  skipped: number;
  failed: Array<{ id: string; message: string }>;
  totalEarnings: number;
};

/**
 * Setujui pembacaan: views dan pendapatan dicatat lewat applyViewUpdateTx. Pembacaan, snapshot, ledger,
 * submission, dan budget berubah dalam satu transaksi, jadi tidak mungkin tercatat setengah jalan.
 */
export async function approveReadings(ids: string[], adminId: string, now = new Date()): Promise<ApproveSummary> {
  const summary: ApproveSummary = { approved: 0, expired: 0, skipped: 0, failed: [], totalEarnings: 0 };

  for (const id of Array.from(new Set(ids))) {
    try {
      const result = await prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM ViewReading WHERE id = ${id} FOR UPDATE`;
        const reading = await tx.viewReading.findUnique({ where: { id } });
        if (!reading || reading.status !== "PENDING") return { kind: "SKIPPED" as const };

        const expire = async (note: string) => {
          await tx.viewReading.update({
            where: { id },
            data: { status: "EXPIRED", reviewedById: adminId, reviewedAt: now, reviewNote: note },
          });
          return { kind: "EXPIRED" as const };
        };

        const sub = await tx.clipSubmission.findUnique({
          where: { id: reading.submissionId },
          select: { status: true, currentViews: true },
        });
        if (!sub || sub.status !== "APPROVED") return expire("Setoran tidak lagi aktif");
        if (reading.latestViews <= sub.currentViews) return expire("Sudah ada views yang lebih baru");

        const res = await applyViewUpdateTx(tx, {
          submissionId: reading.submissionId,
          latestViews: reading.latestViews,
          source: "AUTO_SCRAPER",
          now,
          observedAt: reading.updatedAt,
        });
        await tx.viewReading.update({
          where: { id },
          data: { status: "APPROVED", reviewedById: adminId, reviewedAt: now },
        });
        return { kind: "APPROVED" as const, earnings: res.earnings };
      });

      if (result.kind === "APPROVED") {
        summary.approved += 1;
        summary.totalEarnings += result.earnings;
      } else if (result.kind === "EXPIRED") summary.expired += 1;
      else summary.skipped += 1;
    } catch (err) {
      summary.failed.push({ id, message: err instanceof Error ? err.message : "Gagal menyetujui" });
    }
  }
  return summary;
}

/** Tolak pembacaan: angka scraper tidak dipakai dan saldo clipper tidak berubah. */
export async function rejectReadings(ids: string[], adminId: string, note?: string): Promise<number> {
  const res = await prisma.viewReading.updateMany({
    where: { id: { in: ids }, status: { in: ["PENDING", "HELD"] } },
    data: { status: "REJECTED", reviewedById: adminId, reviewedAt: new Date(), reviewNote: note?.trim() || null },
  });
  return res.count;
}

/**
 * Tahan pembacaan: hanya mengubah status. Sync berhenti membaca video ini sampai dilanjutkan,
 * dan tombol setujui tidak aktif. Saldo tidak berubah.
 */
export async function holdReadings(ids: string[], adminId: string, note?: string): Promise<number> {
  const res = await prisma.viewReading.updateMany({
    where: { id: { in: ids }, status: "PENDING" },
    data: { status: "HELD", reviewedById: adminId, reviewedAt: new Date(), reviewNote: note?.trim() || null },
  });
  return res.count;
}

/**
 * Lanjutkan pembacaan yang ditahan: pembacaan lama ditutup dan video dijadwalkan ulang paling awal,
 * jadi sync berikutnya membaca views terbaru dan memasukkannya ke antrean lagi. Saldo tidak berubah.
 */
export async function resumeReadings(ids: string[], adminId: string, now = new Date()): Promise<number> {
  return prisma.$transaction(async (tx) => {
    const rows = await tx.viewReading.findMany({
      where: { id: { in: ids }, status: "HELD" },
      select: { id: true, submissionId: true },
    });
    if (rows.length === 0) return 0;

    await tx.viewReading.updateMany({
      where: { id: { in: rows.map((r) => r.id) } },
      data: {
        status: "EXPIRED",
        reviewedById: adminId,
        reviewedAt: now,
        reviewNote: "Dilanjutkan: views dicek ulang pada pengecekan berikutnya",
      },
    });
    // lastScrapedAt kosong membuat video didahulukan dan melewati interval.
    await tx.clipSubmission.updateMany({
      where: { id: { in: rows.map((r) => r.submissionId) } },
      data: { lastScrapedAt: null },
    });
    return rows.length;
  });
}

/** Dipanggil saat admin mengisi views manual, supaya pembacaan lama tidak menimpa angka admin. */
export async function expirePendingReadings(submissionId: string, note: string): Promise<void> {
  await prisma.viewReading.updateMany({
    where: { submissionId, status: { in: ["PENDING", "HELD"] } },
    data: { status: "EXPIRED", reviewedAt: new Date(), reviewNote: note },
  });
}

const readingInclude = {
  submission: {
    select: {
      id: true,
      platform: true,
      videoUrl: true,
      currentViews: true,
      paidViews: true,
      campaign: { select: { id: true, title: true, settlementMode: true } },
      clipper: { select: { name: true } },
      socialAccount: { select: { username: true } },
    },
  },
} satisfies Prisma.ViewReadingInclude;

export type PendingReadingRow = Prisma.ViewReadingGetPayload<{ include: typeof readingInclude }>;

/** Antrean untuk ditinjau: yang menunggu dulu, lalu yang ditahan. Satu halaman saja. */
export async function listPendingReadings(page: number): Promise<Paginated<PendingReadingRow>> {
  const where: Prisma.ViewReadingWhereInput = { status: { in: ["PENDING", "HELD"] } };
  const total = await prisma.viewReading.count({ where });
  const pg = paginate(page, total);
  const items = await prisma.viewReading.findMany({
    where,
    // PENDING di depan HELD: urutan abjad terbalik, lalu yang paling lama menunggu.
    orderBy: [{ status: "desc" }, { createdAt: "asc" }],
    skip: pg.skip,
    take: pg.take,
    include: readingInclude,
  });
  return { items, total, page: pg.page, pageCount: pg.pageCount };
}

export async function pendingReadingStats(): Promise<{ count: number; earnings: number; held: number }> {
  const [agg, held] = await Promise.all([
    prisma.viewReading.aggregate({
      where: { status: "PENDING" },
      _count: { _all: true },
      _sum: { estimatedEarnings: true },
    }),
    prisma.viewReading.count({ where: { status: "HELD" } }),
  ]);
  return { count: agg._count._all, earnings: Number(agg._sum.estimatedEarnings ?? 0), held };
}

export async function countPendingReadings(): Promise<number> {
  return prisma.viewReading.count({ where: { status: "PENDING" } });
}
