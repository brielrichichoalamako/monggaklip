import "server-only";
import { prisma } from "@/lib/prisma";
import { countPendingReadings } from "@/services/viewReadings";
import { countClosablePeriods } from "@/services/settlements";
import { getOnboardingStatus } from "@/services/clippers";

/**
 * Satu sumber angka penanda di sidebar (jumlah hal yang perlu tindakan). Dipakai layout saat render pertama
 * dan endpoint /api/nav-badges untuk pembaruan berkala, jadi keduanya selalu sama.
 * Urutan kunci dijaga tetap agar perbandingan antar pembaruan stabil.
 */
export type NavBadges = Record<string, number>;

/** Setoran/pencairan yang ditolak dalam rentang ini masih ditandai di menu clipper (perlu dibaca dan diperbaiki). */
const REJECTED_WINDOW_DAYS = 14;

export async function getAdminBadges(): Promise<NavBadges> {
  const [submissions, socialAccounts, payouts, viewReadings, settlements] = await Promise.all([
    prisma.clipSubmission.count({ where: { status: "PENDING_REVIEW" } }),
    prisma.socialAccount.count({ where: { status: "PENDING" } }),
    prisma.payoutRequest.count({ where: { status: "PENDING" } }),
    countPendingReadings(),
    countClosablePeriods(),
  ]);
  return { submissions, socialAccounts, payouts, viewReadings, settlements };
}

export async function getClipperBadges(userId: string): Promise<NavBadges> {
  const since = new Date(Date.now() - REJECTED_WINDOW_DAYS * 24 * 60 * 60 * 1000);
  const [onboarding, rejectedSubmissions, rejectedPayouts] = await Promise.all([
    getOnboardingStatus(userId),
    prisma.clipSubmission.count({ where: { clipperId: userId, status: "REJECTED", createdAt: { gte: since } } }),
    prisma.payoutRequest.count({ where: { userId, status: "REJECTED", processedAt: { gte: since } } }),
  ]);
  const settings = (onboarding.hasBankAccount ? 0 : 1) + (onboarding.verifiedAccounts > 0 ? 0 : 1);
  return { submissions: rejectedSubmissions, wallet: rejectedPayouts, settings };
}
