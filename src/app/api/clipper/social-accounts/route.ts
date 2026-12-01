import { socialAccountCreateSchema } from "@/lib/validations/social-account";
import { jsonError, jsonFromError, jsonOk, parseBody } from "@/lib/http";
import { guardMutation, MINUTE } from "@/lib/auth/apiGuard";
import { createSocialAccount } from "@/services/socialAccounts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const g = await guardMutation(request, "CLIPPER", { name: "clipper-social", max: 20, windowMs: 60 * MINUTE });
  if (!g.ok) return g.response;

  const parsed = await parseBody(request, socialAccountCreateSchema);
  if (!parsed.ok) return jsonError(400, parsed.message);

  try {
    const account = await createSocialAccount(g.user.id, parsed.data);
    return jsonOk({
      ok: true,
      verificationCode: account.verificationCode,
      message: "Akun ditambahkan. Tempel kode verifikasi di bio akun Anda.",
    });
  } catch (err) {
    return jsonFromError(err, "clipper/social-accounts", "Gagal menambahkan akun");
  }
}
