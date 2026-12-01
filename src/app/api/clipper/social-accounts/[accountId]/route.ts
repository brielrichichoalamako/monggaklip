import { jsonFromError, jsonOk } from "@/lib/http";
import { guardMutation, MINUTE } from "@/lib/auth/apiGuard";
import { deleteSocialAccount } from "@/services/socialAccounts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function DELETE(request: Request, { params }: { params: Promise<{ accountId: string }> }) {
  const g = await guardMutation(request, "CLIPPER", { name: "clipper-social", max: 20, windowMs: 60 * MINUTE });
  if (!g.ok) return g.response;

  const { accountId } = await params;
  try {
    await deleteSocialAccount(g.user.id, accountId);
    return jsonOk({ ok: true, message: "Akun dihapus" });
  } catch (err) {
    return jsonFromError(err, "clipper/social-accounts/delete", "Gagal menghapus akun");
  }
}
