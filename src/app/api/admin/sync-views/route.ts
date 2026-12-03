import { jsonError, jsonOk } from "@/lib/http";
import { guardMutation, MINUTE } from "@/lib/auth/apiGuard";
import { runViewSync, SyncAlreadyRunningError } from "@/services/viewSyncEngine";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Tombol "Sync Views Sekarang" di admin. Memakai antrian dan kuota yang sama dengan cron. */
export async function POST(request: Request) {
  const g = await guardMutation(request, "ADMIN", { name: "admin-sync", max: 10, windowMs: 10 * MINUTE });
  if (!g.ok) return g.response;

  try {
    const summary = await runViewSync({ triggeredByAdmin: true });
    return jsonOk({ ok: true, summary });
  } catch (err) {
    if (err instanceof SyncAlreadyRunningError) return jsonError(409, err.message);
    console.error("[admin/sync-views] gagal", err);
    return jsonError(500, "Sinkronisasi gagal. Lihat log server.");
  }
}
