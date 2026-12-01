import { payoutRequestSchema } from "@/lib/validations/payout";
import { jsonError, jsonFromError, jsonOk, parseBody } from "@/lib/http";
import { guardMutation, MINUTE } from "@/lib/auth/apiGuard";
import { requestPayout } from "@/services/wallet";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const g = await guardMutation(request, "CLIPPER", { name: "clipper-payout", max: 5, windowMs: 60 * MINUTE });
  if (!g.ok) return g.response;

  const parsed = await parseBody(request, payoutRequestSchema);
  if (!parsed.ok) return jsonError(400, parsed.message);

  try {
    await requestPayout(g.user.id, parsed.data.amount);
    return jsonOk({ ok: true, message: "Penarikan diajukan. Admin akan memproses transfer Anda." });
  } catch (err) {
    return jsonFromError(err, "clipper/payouts", "Gagal mengajukan penarikan");
  }
}
