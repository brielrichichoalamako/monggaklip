import "server-only";
import { getSecret } from "@/lib/integrationSecrets";
import { ScraperError } from "@/services/scraper/types";

/** Satu video per run. 45 detik cukup untuk satu URL, dan tetap muat di batas cron ~120 detik. */
const RUN_TIMEOUT_SECS = 45;

/** Jalankan Actor Apify dan kembalikan item dataset. Tidak mengunduh media. */
export async function runApifyDataset<T>(actor: string, input: unknown, label: string): Promise<T[]> {
  const token = await getSecret("APIFY_TOKEN");
  if (!token) throw new ScraperError("NOT_CONFIGURED", "APIFY_TOKEN belum diisi di Pengaturan atau .env");

  const endpoint = new URL(`https://api.apify.com/v2/acts/${actor.replace("/", "~")}/run-sync-get-dataset-items`);
  endpoint.searchParams.set("timeout", String(RUN_TIMEOUT_SECS));

  let res: Response;
  try {
    res = await fetch(endpoint, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(input),
      signal: AbortSignal.timeout((RUN_TIMEOUT_SECS + 15) * 1000),
      cache: "no-store",
    });
  } catch {
    throw new ScraperError("TIMEOUT", `${label} tidak merespons`);
  }

  if (res.status === 401 || res.status === 403) {
    throw new ScraperError("NOT_CONFIGURED", "Token Apify ditolak. Periksa APIFY_TOKEN.");
  }
  if (res.status === 402 || res.status === 429) {
    throw new ScraperError("RATE_LIMITED", "Kuota atau saldo Apify habis");
  }
  if (res.status === 408) {
    throw new ScraperError("TIMEOUT", `${label} melewati batas waktu`);
  }
  if (!res.ok) {
    throw new ScraperError("UPSTREAM_ERROR", `Apify status ${res.status}`);
  }

  const body = (await res.json()) as unknown;
  if (!Array.isArray(body)) throw new ScraperError("UPSTREAM_ERROR", "Hasil Apify bukan daftar item");
  return body as T[];
}
