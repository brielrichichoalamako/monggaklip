import { payoutReviewBodySchema } from "@/lib/validations/payout";
import { jsonError, jsonFromError, jsonOk, parseBody } from "@/lib/http";
import { guardMutation, MINUTE } from "@/lib/auth/apiGuard";
import { reviewPayout } from "@/services/wallet";
import { notifyPayoutProcessed } from "@/services/notifications";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request, { params }: { params: Promise<{ payoutId: string }> }) {
  const g = await guardMutation(request, "ADMIN", { name: "admin-payout", max: 120, windowMs: 10 * MINUTE });
  if (!g.ok) return g.response;

  const { payoutId } = await params;
  const parsed = await parseBody(request, payoutReviewBodySchema);
  if (!parsed.ok) return jsonError(400, parsed.message);

  try {
    const payout = await reviewPayout(payoutId, parsed.data);
    const paid = payout.status === "APPROVED_PAID";
    await notifyPayoutProcessed({
      user: payout.user,
      amountRequested: Number(payout.amountRequested),
      netTransferAmount: Number(payout.netTransferAmount),
      paid,
      notes: payout.adminNotes,
    });
    return jsonOk({ ok: true, message: paid ? "Penarikan ditandai sudah dicairkan" : "Penarikan ditolak, saldo dikembalikan" });
  } catch (err) {
    return jsonFromError(err, "admin/payouts/review", "Gagal memproses penarikan");
  }
}
