import { guardMutation, MINUTE } from "@/lib/auth/apiGuard";
import { jsonFromError, jsonOk } from "@/lib/http";
import { deleteClipperAccount } from "@/services/clippers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function DELETE(request: Request) {
  const g = await guardMutation(request, "CLIPPER", {
    name: "clipper-delete-account",
    max: 5,
    windowMs: 60 * MINUTE,
  });
  if (!g.ok) return g.response;

  try {
    await deleteClipperAccount(g.user.id);
    return jsonOk({ ok: true, message: "Akun Anda telah dihapus" });
  } catch (err) {
    return jsonFromError(err, "clipper/account/delete", "Gagal menghapus akun");
  }
}
