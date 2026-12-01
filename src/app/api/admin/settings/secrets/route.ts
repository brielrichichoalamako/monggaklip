import { integrationSecretsSchema } from "@/lib/validations/settings";
import { jsonError, jsonFromError, jsonOk, parseBody } from "@/lib/http";
import { guardMutation, MINUTE } from "@/lib/auth/apiGuard";
import { updateSecrets, type IntegrationSecretKey } from "@/lib/integrationSecrets";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const g = await guardMutation(request, "ADMIN", { name: "admin-secrets", max: 20, windowMs: 10 * MINUTE });
  if (!g.ok) return g.response;

  const parsed = await parseBody(request, integrationSecretsSchema);
  if (!parsed.ok) return jsonError(400, parsed.message);

  const next: Partial<Record<IntegrationSecretKey, string>> = {};
  for (const [key, value] of Object.entries(parsed.data)) {
    if (typeof value === "string" && value.trim()) next[key as IntegrationSecretKey] = value.trim();
  }
  if (Object.keys(next).length === 0) return jsonError(400, "Isi minimal satu kredensial. Kolom kosong tidak mengubah nilai lama.");

  try {
    await updateSecrets(next);
    return jsonOk({ ok: true, message: "Kredensial disimpan" });
  } catch (err) {
    return jsonFromError(err, "admin/settings/secrets", "Gagal menyimpan kredensial");
  }
}
