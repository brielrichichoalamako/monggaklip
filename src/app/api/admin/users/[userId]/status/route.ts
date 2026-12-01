import { userStatusSchema } from "@/lib/validations/profile";
import { jsonError, jsonFromError, jsonOk, parseBody } from "@/lib/http";
import { guardMutation, MINUTE } from "@/lib/auth/apiGuard";
import { setUserActive } from "@/services/clippers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request, { params }: { params: Promise<{ userId: string }> }) {
  const g = await guardMutation(request, "ADMIN", { name: "admin-user", max: 60, windowMs: 10 * MINUTE });
  if (!g.ok) return g.response;

  const { userId } = await params;
  const parsed = await parseBody(request, userStatusSchema);
  if (!parsed.ok) return jsonError(400, parsed.message);

  try {
    const user = await setUserActive(g.user.id, userId, parsed.data.isActive);
    return jsonOk({ ok: true, message: user.isActive ? "Akun diaktifkan" : "Akun dinonaktifkan" });
  } catch (err) {
    return jsonFromError(err, "admin/users/status", "Gagal mengubah status akun");
  }
}
