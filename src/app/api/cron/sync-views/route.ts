import { timingSafeEqual } from "node:crypto";
import { jsonError, jsonOk } from "@/lib/http";
import { getSecret } from "@/lib/integrationSecrets";
import { runViewSync, SyncAlreadyRunningError } from "@/services/viewSyncEngine";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Bandingkan secret dengan waktu konstan agar tidak bocor lewat timing. */
function secretMatches(provided: string | null, expected: string): boolean {
  if (!provided) return false;
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Dipanggil oleh Hostinger Cron Jobs, disarankan lewat:
 *   node --env-file=.../hbuilds/config/.env .../scripts/run-cron.mjs sync-views
 * Atau via curl:
 *   curl -fsS -H "x-cron-secret: $CRON_SECRET" https://klip.monggadreams.com/api/cron/sync-views
 * Setiap panggilan memproses satu batch kecil agar tetap di bawah batas 120 detik per request.
 */
async function handle(request: Request) {
  const expected = await getSecret("CRON_SECRET");
  if (!expected) return jsonError(503, "CRON_SECRET belum diisi");

  const bearer = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? null;
  const provided = request.headers.get("x-cron-secret") ?? bearer;
  if (!secretMatches(provided, expected)) return jsonError(401, "Tidak berwenang");

  try {
    const summary = await runViewSync({ triggeredByAdmin: false });
    return jsonOk({ ok: true, summary });
  } catch (err) {
    if (err instanceof SyncAlreadyRunningError) return jsonError(409, err.message);
    console.error("[cron/sync-views] gagal", err);
    return jsonError(500, "Sinkronisasi gagal. Lihat log server.");
  }
}

export const GET = handle;
export const POST = handle;
