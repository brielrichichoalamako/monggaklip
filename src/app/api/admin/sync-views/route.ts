import { jsonError, jsonOk } from "@/lib/http";
import { getApiUser } from "@/lib/auth/session";
import { rateLimit } from "@/lib/rateLimit";
import { runViewSync, SyncAlreadyRunningError } from "@/services/viewSyncEngine";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Tombol "Sync Views Sekarang" di admin. Memakai antrian dan kuota yang sama dengan cron. */
export async function POST() {
  const admin = await getApiUser("ADMIN");
  if (!admin) return jsonError(403, "Hanya admin yang bisa menjalankan sinkronisasi");

  const limit = rateLimit(`admin-sync:${admin.id}`, 10, 10 * 60_000);
  if (!limit.ok) return jsonError(429, "Tunggu sebentar sebelum sinkronisasi lagi.", { retryAfter: limit.retryAfterSec });

  try {
    const summary = await runViewSync({ triggeredByAdmin: true });
    return jsonOk({ ok: true, summary });
  } catch (err) {
    if (err instanceof SyncAlreadyRunningError) return jsonError(409, err.message);
    console.error("[admin/sync-views] gagal", err);
    return jsonError(500, "Sinkronisasi gagal. Lihat log server.");
  }
}
