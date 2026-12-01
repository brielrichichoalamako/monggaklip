import { platformSettingsSchema } from "@/lib/validations/settings";
import { jsonError, jsonFromError, jsonOk, parseBody } from "@/lib/http";
import { guardMutation, MINUTE } from "@/lib/auth/apiGuard";
import { updatePlatformSettings } from "@/services/platformConfig";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const g = await guardMutation(request, "ADMIN", { name: "admin-settings", max: 30, windowMs: 10 * MINUTE });
  if (!g.ok) return g.response;

  const parsed = await parseBody(request, platformSettingsSchema);
  if (!parsed.ok) return jsonError(400, parsed.message);

  try {
    await updatePlatformSettings(parsed.data);
    return jsonOk({ ok: true, message: "Pengaturan disimpan" });
  } catch (err) {
    return jsonFromError(err, "admin/settings", "Gagal menyimpan pengaturan");
  }
}
