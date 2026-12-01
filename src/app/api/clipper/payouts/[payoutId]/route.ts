import { jsonFromError, jsonOk } from "@/lib/http";
import { guardMutation, MINUTE } from "@/lib/auth/apiGuard";
import { cancelPayout } from "@/services/wallet";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Clipper membatalkan penarikan yang belum diproses admin. Saldo dikembalikan. */
export async function DELETE(request: Request, { params }: { params: Promise<{ payoutId: string }> }) {
  const g = await guardMutation(request, "CLIPPER", { name: "clipper-payout-cancel", max: 20, windowMs: 60 * MINUTE });
  if (!g.ok) return g.response;

  const { payoutId } = await params;
  try {
    await cancelPayout(g.user.id, payoutId);
    return jsonOk({ ok: true, message: "Penarikan dibatalkan, saldo dikembalikan" });
  } catch (err) {
    return jsonFromError(err, "clipper/payouts/cancel", "Gagal membatalkan penarikan");
  }
}
