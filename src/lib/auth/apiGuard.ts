import "server-only";
import { jsonError } from "@/lib/http";
import { rateLimit } from "@/lib/rateLimit";
import { getApiUser, type CurrentUser } from "@/lib/auth/session";
import type { Role } from "@/lib/constants";

type Guarded = { ok: true; user: CurrentUser } | { ok: false; response: Response };

/** Tolak permintaan lintas situs: header Origin (jika ada) harus sama dengan host tujuan. */
function sameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

/**
 * Pemeriksaan standar untuk Route Handler yang mengubah data:
 * origin sama, user aktif dengan role yang benar, dan rate limit per user.
 */
export async function guardMutation(
  request: Request,
  role: Role | undefined,
  limit: { name: string; max: number; windowMs: number },
): Promise<Guarded> {
  if (!sameOrigin(request)) return { ok: false, response: jsonError(403, "Permintaan ditolak") };

  const user = await getApiUser(role);
  if (!user) {
    return {
      ok: false,
      response: jsonError(role === "ADMIN" ? 403 : 401, role === "ADMIN" ? "Hanya admin yang bisa melakukan ini" : "Silakan masuk terlebih dahulu"),
    };
  }

  const rl = rateLimit(`${limit.name}:${user.id}`, limit.max, limit.windowMs);
  if (!rl.ok) {
    return { ok: false, response: jsonError(429, "Terlalu banyak permintaan. Coba lagi sebentar lagi.", { retryAfter: rl.retryAfterSec }) };
  }
  return { ok: true, user };
}

export const MINUTE = 60_000;
