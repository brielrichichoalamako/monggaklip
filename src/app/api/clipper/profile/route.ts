import { profileSchema } from "@/lib/validations/profile";
import { jsonError, jsonFromError, jsonOk, parseBody } from "@/lib/http";
import { guardMutation, MINUTE } from "@/lib/auth/apiGuard";
import { updateProfile } from "@/services/clippers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const g = await guardMutation(request, "CLIPPER", { name: "clipper-profile", max: 20, windowMs: 60 * MINUTE });
  if (!g.ok) return g.response;

  const parsed = await parseBody(request, profileSchema);
  if (!parsed.ok) return jsonError(400, parsed.message);

  try {
    await updateProfile(g.user.id, parsed.data);
    return jsonOk({ ok: true, message: "Profil disimpan" });
  } catch (err) {
    return jsonFromError(err, "clipper/profile", "Gagal menyimpan profil");
  }
}
