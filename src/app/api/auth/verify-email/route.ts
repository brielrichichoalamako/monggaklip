import { verifyEmailSchema } from "@/lib/validations/auth";
import { jsonError, jsonOk, parseBody } from "@/lib/http";
import { clientIp, rateLimit } from "@/lib/rateLimit";
import { verifyEmailToken } from "@/services/auth/accounts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const REASON_MESSAGE = {
  INVALID: "Tautan verifikasi tidak valid.",
  EXPIRED: "Tautan verifikasi sudah kedaluwarsa. Minta kirim ulang.",
  USED: "Email ini sudah terverifikasi. Silakan masuk.",
} as const;

export async function POST(request: Request) {
  const limit = rateLimit(`verify:${clientIp(request.headers)}`, 20, 15 * 60_000);
  if (!limit.ok) return jsonError(429, "Terlalu banyak percobaan. Coba lagi nanti.", { retryAfter: limit.retryAfterSec });

  const parsed = await parseBody(request, verifyEmailSchema);
  if (!parsed.ok) return jsonError(400, parsed.message);

  const result = await verifyEmailToken(parsed.data.token);
  if (!result.ok) return jsonError(400, REASON_MESSAGE[result.reason], { reason: result.reason });

  return jsonOk({ ok: true, message: "Email berhasil diverifikasi. Silakan masuk." });
}
