import { z } from "zod";
import { emailSchema } from "@/lib/validations/auth";
import { jsonError, jsonOk, parseBody } from "@/lib/http";
import { clientIp, rateLimit } from "@/lib/rateLimit";
import { resendVerification } from "@/services/auth/accounts";
import { EmailNotConfiguredError } from "@/lib/mail/brevo";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const schema = z.object({ email: emailSchema });

export async function POST(request: Request) {
  const limit = rateLimit(`resend:${clientIp(request.headers)}`, 5, 15 * 60_000);
  if (!limit.ok) return jsonError(429, "Terlalu banyak permintaan. Coba lagi nanti.", { retryAfter: limit.retryAfterSec });

  const parsed = await parseBody(request, schema);
  if (!parsed.ok) return jsonError(400, parsed.message);

  try {
    await resendVerification(parsed.data.email);
  } catch (err) {
    if (err instanceof EmailNotConfiguredError) return jsonError(503, err.message);
    console.error("[resend-verification] gagal", err);
  }

  // Selalu respons sama, supaya tidak membocorkan email yang terdaftar.
  return jsonOk({ ok: true, message: "Jika akun perlu verifikasi, tautan baru sudah dikirim." });
}
