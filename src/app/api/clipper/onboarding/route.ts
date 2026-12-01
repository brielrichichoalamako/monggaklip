import { jsonFromError, jsonOk } from "@/lib/http";
import { guardMutation, MINUTE } from "@/lib/auth/apiGuard";
import { completeOnboarding } from "@/services/clippers";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const g = await guardMutation(request, "CLIPPER", { name: "clipper-onboarding", max: 20, windowMs: 60 * MINUTE });
  if (!g.ok) return g.response;

  try {
    await completeOnboarding(g.user.id);
    return jsonOk({ ok: true, message: "Selamat datang di dashboard" });
  } catch (err) {
    return jsonFromError(err, "clipper/onboarding", "Gagal menyelesaikan onboarding");
  }
}
