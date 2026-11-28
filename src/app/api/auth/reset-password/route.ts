import { resetPasswordSchema } from "@/lib/validations/auth";
import { jsonError, jsonOk, parseBody } from "@/lib/http";
import { clientIp, rateLimit } from "@/lib/rateLimit";
import { resetPassword } from "@/services/auth/accounts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const REASON_MESSAGE = {
  INVALID: "Tautan reset tidak valid.",
  EXPIRED: "Tautan reset sudah kedaluwarsa. Minta tautan baru.",
  USED: "Tautan reset sudah pernah dipakai. Minta tautan baru.",
} as const;

export async function POST(request: Request) {
  const limit = rateLimit(`reset:${clientIp(request.headers)}`, 10, 15 * 60_000);
  if (!limit.ok) return jsonError(429, "Terlalu banyak percobaan. Coba lagi nanti.", { retryAfter: limit.retryAfterSec });

  const parsed = await parseBody(request, resetPasswordSchema);
  if (!parsed.ok) return jsonError(400, parsed.message);

  const result = await resetPassword(parsed.data);
  if (!result.ok) return jsonError(400, REASON_MESSAGE[result.reason]);

  return jsonOk({ ok: true, message: "Password berhasil diubah. Silakan masuk." });
}
