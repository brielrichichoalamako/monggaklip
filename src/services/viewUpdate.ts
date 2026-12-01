import "server-only";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { BUDGET_AUTO_PAUSE_RATIO, type Platform, type SnapshotSettlementStatus, type SnapshotSource } from "@/lib/constants";
import { computeViewEarnings, roundMoney, shouldPauseForBudget } from "@/lib/finance";
import { periodKeyOf, shiftPeriodKey } from "@/lib/period";

/**
 * Satu-satunya tempat yang mengubah saldo, ledger, dan budget sebagai hasil views. Untuk kampanye bulanan,
 * budget tetap terpotong di sini, tetapi saldo baru bertambah saat tutup buku (services/settlements.ts).
 * Views dari scraper tidak memanggil ini langsung: mereka antre di ViewReading sampai
 * admin menyetujui (lihat services/viewReadings.ts). Input manual admin memanggilnya langsung.
 */

export type ViewUpdateInput = {
  submissionId: string;
  latestViews: number;
  source: SnapshotSource;
  now?: Date;
  /** Saat views dibaca. Default `now`. Menentukan periode bulanan selama periodenya belum ditutup. */
  observedAt?: Date;
};

export type ViewUpdateResult = {
  latestViews: number;
  billable: number;
  paidDelta: number;
  earnings: number;
  budgetPauseTriggered: boolean;
  budgetPauseRatio: number;
  settlementStatus: SnapshotSettlementStatus;
  periodKey: string;
};

async function getCutoffDayTx(tx: Prisma.TransactionClient): Promise<number | null> {
  const cfg = await tx.platformConfig.findUnique({ where: { id: "default" }, select: { cutoffDayOfMonth: true } });
  return cfg ? cfg.cutoffDayOfMonth : 20;
}

/**
 * Periode untuk pendapatan bulanan. Baris SettlementPeriod dikunci bersama (shared lock) supaya tutup buku
 * menunggu transaksi ini selesai. Jika periode saat views dibaca sudah ditutup, pendapatan masuk ke periode aktif berikutnya.
 */
async function resolveMonthlyPeriod(
  tx: Prisma.TransactionClient,
  observedAt: Date,
  now: Date,
  cutoffDay: number | null,
): Promise<string> {
  const observedKey = periodKeyOf(observedAt, cutoffDay);
  const rows = await tx.$queryRaw<{ status: string }[]>`
    SELECT status FROM SettlementPeriod WHERE periodKey = ${observedKey} LOCK IN SHARE MODE`;
  if (!rows[0] || rows[0].status === "OPEN") return observedKey;

  let candidate = periodKeyOf(now, cutoffDay);
  for (let i = 0; i < 6; i++) {
    const nextRows = await tx.$queryRaw<{ status: string }[]>`
      SELECT status FROM SettlementPeriod WHERE periodKey = ${candidate} LOCK IN SHARE MODE`;
    if (!nextRows[0] || nextRows[0].status === "OPEN") return candidate;
    candidate = shiftPeriodKey(candidate, 1);
  }
  return candidate;
}

/**
 * Terapkan satu pembacaan views ke submission di dalam transaksi `tx`. Snapshot, ledger, submission,
 * dan budget kampanye berubah bersama. Baris dikunci dengan FOR UPDATE agar dua proses tidak
 * membayar views yang sama dua kali.
 */
export async function applyViewUpdateTx(tx: Prisma.TransactionClient, input: ViewUpdateInput): Promise<ViewUpdateResult> {
  const sub = await tx.clipSubmission.findUnique({ where: { id: input.submissionId }, select: { id: true, campaignId: true } });
  if (!sub) throw new Error("Submission tidak ditemukan");

  // Kunci baris kampanye dulu (urutan tetap: campaign lalu submission untuk menghindari deadlock).
  await tx.$queryRaw`SELECT id FROM Campaign WHERE id = ${sub.campaignId} FOR UPDATE`;
  await tx.$queryRaw`SELECT id FROM ClipSubmission WHERE id = ${input.submissionId} FOR UPDATE`;

  const submission = await tx.clipSubmission.findUniqueOrThrow({
    where: { id: input.submissionId },
    include: { campaign: true },
  });

  if (submission.status !== "APPROVED") {
    throw new Error("Views hanya bisa dicatat untuk submission yang sudah disetujui");
  }

  const campaign = submission.campaign;
  const platform = submission.platform as Platform;
  const rate = await tx.campaignPlatformRate.findUnique({
    where: { campaignId_platform: { campaignId: campaign.id, platform } },
  });
  if (!rate || !rate.isEnabled) throw new Error("Platform tidak aktif untuk kampanye ini");

  if (input.source === "ADMIN_MANUAL" && input.latestViews < submission.currentViews) {
    throw new Error(`Views baru (${input.latestViews}) lebih kecil dari views tercatat (${submission.currentViews})`);
  }

  const now = input.now ?? new Date();
  const latestViews = Math.max(0, Math.floor(input.latestViews));
  const cpm = Number(rate.cpmRate);
  const paidViews = submission.paidViews;
  const campaignActive = campaign.status === "ACTIVE";

  const { billable, earnings: capped, paidDelta } = computeViewEarnings({
    latestViews,
    paidViews,
    earnedSoFar: Number(submission.totalEarned),
    cpmRate: cpm,
    minViewsThreshold: campaign.minViewsThreshold,
    maxEarnPerVideo: campaign.maxEarnPerVideo === null ? null : Number(campaign.maxEarnPerVideo),
    maxViewsPerVideo: campaign.maxViewsPerVideo,
    campaignTotalBudget: Number(campaign.totalBudget),
    campaignUsedBudget: Number(campaign.usedBudget),
    campaignActive,
  });

  const observedAt = input.observedAt && input.observedAt.getTime() < now.getTime() ? input.observedAt : now;
  const monthly = campaign.settlementMode === "MONTHLY" && capped > 0;
  const cutoffDay = await getCutoffDayTx(tx);
  const periodKey = monthly ? await resolveMonthlyPeriod(tx, observedAt, now, cutoffDay) : periodKeyOf(observedAt, cutoffDay);
  const settlementStatus: SnapshotSettlementStatus = monthly ? "UNSETTLED" : "INSTANT";

  await tx.viewSnapshot.create({
    data: {
      submissionId: submission.id,
      recordedViews: latestViews,
      deltaViews: paidDelta,
      calculatedEarnings: capped,
      cpmApplied: cpm,
      source: input.source,
      observedAt,
      periodKey,
      settlementStatus,
    },
  });

  // Kampanye bulanan: saldo baru bertambah saat tutup buku (services/settlements.ts).
  if (capped > 0 && !monthly) {
    await tx.walletLedger.create({
      data: {
        userId: submission.clipperId,
        type: "EARNING_CREDIT",
        amount: capped,
        referenceId: submission.id,
        description: `Views +${paidDelta.toLocaleString("id-ID")} @ ${cpm}/1.000`,
      },
    });
  }

  const newTotalEarned = roundMoney(Number(submission.totalEarned) + capped);
  await tx.clipSubmission.update({
    where: { id: submission.id },
    data: {
      currentViews: latestViews,
      paidViews: paidViews + paidDelta,
      totalEarned: newTotalEarned,
      lastScrapedAt: input.source === "AUTO_SCRAPER" ? now : submission.lastScrapedAt,
    },
  });

  let budgetPauseTriggered = false;
  if (capped > 0) {
    const newUsed = roundMoney(Number(campaign.usedBudget) + capped);
    // Auto-pause saat terpakai >= 95% budget (lihat BUDGET_AUTO_PAUSE_RATIO di constants).
    budgetPauseTriggered =
      campaignActive && shouldPauseForBudget({ totalBudget: Number(campaign.totalBudget), usedBudget: newUsed });

    await tx.campaign.update({
      where: { id: campaign.id },
      data: {
        usedBudget: newUsed,
        ...(budgetPauseTriggered ? { status: "PAUSED_BUDGET" } : {}),
      },
    });
  }

  return {
    latestViews,
    billable,
    paidDelta,
    earnings: capped,
    budgetPauseTriggered,
    budgetPauseRatio: BUDGET_AUTO_PAUSE_RATIO,
    settlementStatus,
    periodKey,
  };
}

/** Versi satu transaksi mandiri, dipakai input manual admin dan pembacaan tanpa uang. */
export function applyViewUpdate(input: ViewUpdateInput): Promise<ViewUpdateResult> {
  return prisma.$transaction((tx) => applyViewUpdateTx(tx, input));
}
