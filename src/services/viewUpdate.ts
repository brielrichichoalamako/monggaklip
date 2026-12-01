import "server-only";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { BUDGET_AUTO_PAUSE_RATIO, type Platform, type SnapshotSource } from "@/lib/constants";
import { computeViewEarnings, roundMoney, shouldPauseForBudget } from "@/lib/finance";

/**
 * Satu-satunya tempat yang mengubah saldo, ledger, dan budget sebagai hasil views.
 * Views dari scraper tidak memanggil ini langsung: mereka antre di ViewReading sampai
 * admin menyetujui (lihat services/viewReadings.ts). Input manual admin memanggilnya langsung.
 */

export type ViewUpdateInput = {
  submissionId: string;
  latestViews: number;
  source: SnapshotSource;
  now?: Date;
};

export type ViewUpdateResult = {
  latestViews: number;
  billable: number;
  paidDelta: number;
  earnings: number;
  budgetPauseTriggered: boolean;
  budgetPauseRatio: number;
};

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
    campaignTotalBudget: Number(campaign.totalBudget),
    campaignUsedBudget: Number(campaign.usedBudget),
    campaignActive,
  });

  await tx.viewSnapshot.create({
    data: {
      submissionId: submission.id,
      recordedViews: latestViews,
      deltaViews: paidDelta,
      calculatedEarnings: capped,
      cpmApplied: cpm,
      source: input.source,
    },
  });

  if (capped > 0) {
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
  };
}

/** Versi satu transaksi mandiri, dipakai input manual admin dan pembacaan tanpa uang. */
export function applyViewUpdate(input: ViewUpdateInput): Promise<ViewUpdateResult> {
  return prisma.$transaction((tx) => applyViewUpdateTx(tx, input));
}
