import { bankAccountSchema } from "@/lib/validations/payout";
import { jsonError, jsonFromError, jsonOk, parseBody } from "@/lib/http";
import { guardMutation, MINUTE } from "@/lib/auth/apiGuard";
import { upsertBankAccount } from "@/services/wallet";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const g = await guardMutation(request, "CLIPPER", { name: "clipper-bank", max: 10, windowMs: 60 * MINUTE });
  if (!g.ok) return g.response;

  const parsed = await parseBody(request, bankAccountSchema);
  if (!parsed.ok) return jsonError(400, parsed.message);

  try {
    await upsertBankAccount(g.user.id, parsed.data);
    return jsonOk({ ok: true, message: "Data rekening disimpan" });
  } catch (err) {
    return jsonFromError(err, "clipper/bank-account", "Gagal menyimpan rekening");
  }
}
