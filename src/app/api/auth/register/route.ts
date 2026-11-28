import { registerSchema } from "@/lib/validations/auth";
import { jsonError, jsonOk, parseBody } from "@/lib/http";
import { clientIp, rateLimit } from "@/lib/rateLimit";
import { registerUser } from "@/services/auth/accounts";
import { EmailNotConfiguredError } from "@/lib/mail/brevo";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const GENERIC_MESSAGE =
  "Jika email valid, tautan verifikasi sudah dikirim. Cek kotak masuk atau folder spam Anda.";

export async function POST(request: Request) {
  const limit = rateLimit(`register:${clientIp(request.headers)}`, 10, 15 * 60_000);
  if (!limit.ok) return jsonError(429, "Terlalu banyak percobaan. Coba lagi nanti.", { retryAfter: limit.retryAfterSec });

  const parsed = await parseBody(request, registerSchema);
  if (!parsed.ok) return jsonError(400, parsed.message);

  try {
    await registerUser(parsed.data);
  } catch (err) {
    if (err instanceof EmailNotConfiguredError) return jsonError(503, err.message);
    console.error("[register] gagal", err);
    return jsonError(500, "Pendaftaran gagal. Coba lagi beberapa saat.");
  }

  return jsonOk({ ok: true, message: GENERIC_MESSAGE });
}
