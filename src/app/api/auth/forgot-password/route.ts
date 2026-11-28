import { forgotPasswordSchema } from "@/lib/validations/auth";
import { jsonError, jsonOk, parseBody } from "@/lib/http";
import { clientIp, rateLimit } from "@/lib/rateLimit";
import { requestPasswordReset } from "@/services/auth/accounts";
import { EmailNotConfiguredError } from "@/lib/mail/brevo";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const limit = rateLimit(`forgot:${clientIp(request.headers)}`, 5, 15 * 60_000);
  if (!limit.ok) return jsonError(429, "Terlalu banyak permintaan. Coba lagi nanti.", { retryAfter: limit.retryAfterSec });

  const parsed = await parseBody(request, forgotPasswordSchema);
  if (!parsed.ok) return jsonError(400, parsed.message);

  try {
    await requestPasswordReset(parsed.data.email);
  } catch (err) {
    if (err instanceof EmailNotConfiguredError) return jsonError(503, err.message);
    console.error("[forgot-password] gagal", err);
  }

  return jsonOk({
    ok: true,
    message: "Jika email terdaftar, tautan reset password sudah dikirim.",
  });
}
