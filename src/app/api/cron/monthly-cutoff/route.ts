import { timingSafeEqual } from "node:crypto";
import { jsonError, jsonOk } from "@/lib/http";
import { getSecret } from "@/lib/integrationSecrets";
import { runScheduledCutoff } from "@/services/settlements";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function secretMatches(provided: string | null, expected: string): boolean {
  if (!provided) return false;
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Dipanggil oleh Hostinger Cron Jobs (harian pukul 00:05 WIB), disarankan lewat:
 *   node --env-file=.../hbuilds/config/.env .../scripts/run-cron.mjs monthly-cutoff
 * Atau via curl:
 *   curl -fsS -H "x-cron-secret: $CRON_SECRET" https://klip.monggadreams.com/api/cron/monthly-cutoff
 * Idempoten: hanya mengeksekusi tutup buku + auto-payout jika periode sudah melewati tanggal cutoff.
 */
async function handle(request: Request) {
  const expected = await getSecret("CRON_SECRET");
  if (!expected) return jsonError(503, "CRON_SECRET belum diisi");

  const bearer = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ?? null;
  const provided = request.headers.get("x-cron-secret") ?? bearer;
  if (!secretMatches(provided, expected)) return jsonError(401, "Tidak berwenang");

  try {
    const result = await runScheduledCutoff();
    return jsonOk({ ok: true, result });
  } catch (err) {
    console.error("[cron/monthly-cutoff] gagal", err);
    return jsonError(500, "Tutup buku otomatis gagal. Lihat log server.");
  }
}

export const GET = handle;
export const POST = handle;
