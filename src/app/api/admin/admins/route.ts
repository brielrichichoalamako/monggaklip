import { createAdminSchema } from "@/lib/validations/profile";
import { jsonError, jsonFromError, jsonOk, parseBody } from "@/lib/http";
import { guardMutation, MINUTE } from "@/lib/auth/apiGuard";
import { createAdmin } from "@/services/admins";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const g = await guardMutation(request, "ADMIN", { name: "admin-create", max: 10, windowMs: 10 * MINUTE });
  if (!g.ok) return g.response;

  const parsed = await parseBody(request, createAdminSchema);
  if (!parsed.ok) return jsonError(400, parsed.message);

  try {
    const admin = await createAdmin(g.user.id, parsed.data);
    return jsonOk({ ok: true, message: `Admin ${admin.name} ditambahkan` });
  } catch (err) {
    return jsonFromError(err, "admin/admins", "Gagal menambah admin");
  }
}
