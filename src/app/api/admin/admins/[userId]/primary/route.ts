import { jsonFromError, jsonOk } from "@/lib/http";
import { guardMutation, MINUTE } from "@/lib/auth/apiGuard";
import { setPrimaryAdmin } from "@/services/admins";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request, { params }: { params: Promise<{ userId: string }> }) {
  const g = await guardMutation(request, "ADMIN", { name: "admin-primary", max: 10, windowMs: 10 * MINUTE });
  if (!g.ok) return g.response;

  const { userId } = await params;
  try {
    const admin = await setPrimaryAdmin(g.user.id, userId);
    return jsonOk({ ok: true, message: `${admin.name} sekarang menjadi admin utama` });
  } catch (err) {
    return jsonFromError(err, "admin/admins/primary", "Gagal mengubah admin utama");
  }
}
