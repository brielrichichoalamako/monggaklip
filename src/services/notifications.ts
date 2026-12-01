import "server-only";
import { getAppUrl } from "@/lib/env";
import { formatIDR } from "@/lib/finance";
import { sendEmail } from "@/lib/mail/brevo";
import {
  monthlySettlementEmail,
  payoutProcessedEmail,
  socialAccountReviewedEmail,
  submissionReviewedEmail,
} from "@/lib/mail/templates";
import { periodLabel } from "@/lib/period";
import { PLATFORM_LABELS, type Platform } from "@/lib/constants";

type Recipient = { name: string; email: string };

/** Notifikasi bersifat best-effort: kegagalan kirim email tidak membatalkan aksi admin. */
async function deliver(tag: string, to: string, mail: { subject: string; html: string; text: string }) {
  try {
    await sendEmail({ to, ...mail });
  } catch (err) {
    console.error(`[notify:${tag}] gagal kirim email`, err instanceof Error ? err.message : err);
  }
}

export function notifySubmissionReviewed(params: {
  clipper: Recipient;
  campaignTitle: string;
  videoUrl: string;
  approved: boolean;
  reason?: string | null;
}) {
  return deliver(
    "submission",
    params.clipper.email,
    submissionReviewedEmail({
      name: params.clipper.name,
      campaignTitle: params.campaignTitle,
      videoUrl: params.videoUrl,
      approved: params.approved,
      reason: params.reason,
      url: `${getAppUrl()}/dashboard/submissions`,
    }),
  );
}

export function notifySocialAccountReviewed(params: {
  user: Recipient;
  platform: string;
  username: string;
  verified: boolean;
}) {
  const label = PLATFORM_LABELS[params.platform as Platform] ?? params.platform;
  return deliver(
    "social-account",
    params.user.email,
    socialAccountReviewedEmail({
      name: params.user.name,
      platformLabel: label,
      username: params.username,
      verified: params.verified,
      url: `${getAppUrl()}${params.verified ? "/dashboard/campaigns" : "/dashboard/settings"}`,
    }),
  );
}

export function notifyMonthlySettlement(params: {
  user: Recipient;
  periodKey: string;
  amount: number;
  campaignCount: number;
}) {
  return deliver(
    "monthly-settlement",
    params.user.email,
    monthlySettlementEmail({
      name: params.user.name,
      periodLabel: periodLabel(params.periodKey),
      amount: formatIDR(params.amount),
      campaignCount: params.campaignCount,
      url: `${getAppUrl()}/dashboard/wallet`,
    }),
  );
}

export function notifyPayoutProcessed(params: {
  user: Recipient;
  amountRequested: number;
  netTransferAmount: number;
  paid: boolean;
  notes?: string | null;
}) {
  return deliver(
    "payout",
    params.user.email,
    payoutProcessedEmail({
      name: params.user.name,
      amount: formatIDR(params.amountRequested),
      net: formatIDR(params.netTransferAmount),
      paid: params.paid,
      notes: params.notes,
      url: `${getAppUrl()}/dashboard/wallet`,
    }),
  );
}
