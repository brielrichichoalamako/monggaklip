/**
 * Runner SSOT untuk Hostinger Cron Jobs.
 * Membaca AUTH_URL dan CRON_SECRET langsung dari environment Hostinger (--env-file=...)
 * sehingga secret tidak pernah diduplikasi di command cron maupun terlihat di process list.
 *
 * Penggunaan di Hostinger Cron Job (Node.js):
 *   /opt/alt/alt-nodejs22/root/bin/node \
 *     --env-file=/home/u668276582/domains/klip.monggadreams.com/hbuilds/config/.env \
 *     /home/u668276582/domains/klip.monggadreams.com/hbuilds/current/nodejs/scripts/run-cron.mjs sync-views
 */

const ALLOWED_JOBS = new Set(["sync-views", "monthly-cutoff"]);
const job = process.argv[2];

if (!job || !ALLOWED_JOBS.has(job)) {
  console.error(`Penggunaan: node scripts/run-cron.mjs <${Array.from(ALLOWED_JOBS).join("|")}>`);
  process.exit(2);
}

const baseUrl = (process.env.AUTH_URL ?? "").trim().replace(/\/$/, "");
const cronSecret = (process.env.CRON_SECRET ?? "").trim();

if (!baseUrl) {
  console.error("[cron] AUTH_URL belum diisi di environment.");
  process.exit(1);
}
if (!cronSecret) {
  console.error("[cron] CRON_SECRET belum diisi di environment.");
  process.exit(1);
}

const endpoint = `${baseUrl}/api/cron/${job}`;
const controller = new AbortController();
const timer = setTimeout(() => controller.abort(), 115_000);

try {
  const res = await fetch(endpoint, {
    method: "POST",
    headers: {
      "x-cron-secret": cronSecret,
      "user-agent": "monggaklip-hostinger-cron/1.0",
    },
    signal: controller.signal,
  });

  const body = await res.text();
  if (!res.ok) {
    console.error(`[cron:${job}] HTTP ${res.status}: ${body.slice(0, 500)}`);
    process.exit(1);
  }

  console.log(`[cron:${job}] OK (${res.status}): ${body.slice(0, 500)}`);
} catch (err) {
  console.error(`[cron:${job}] Gagal menghubungi ${endpoint}:`, err instanceof Error ? err.message : err);
  process.exit(1);
} finally {
  clearTimeout(timer);
}
