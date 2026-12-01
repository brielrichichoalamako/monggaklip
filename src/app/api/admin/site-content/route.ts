import { landingContentSchema } from "@/lib/siteContent/schema";
import { jsonError, jsonFromError, jsonOk, parseBody } from "@/lib/http";
import { guardMutation, MINUTE } from "@/lib/auth/apiGuard";
import { saveLandingContent } from "@/services/siteContent";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const g = await guardMutation(request, "ADMIN", { name: "admin-site-content", max: 60, windowMs: 10 * MINUTE });
  if (!g.ok) return g.response;

  const parsed = await parseBody(request, landingContentSchema);
  if (!parsed.ok) return jsonError(400, parsed.message);

  try {
    await saveLandingContent(parsed.data);
    return jsonOk({ ok: true, message: "Konten landing disimpan" });
  } catch (err) {
    return jsonFromError(err, "admin/site-content", "Gagal menyimpan konten");
  }
}
