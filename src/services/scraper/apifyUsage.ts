import "server-only";
import { getSecret } from "@/lib/integrationSecrets";

/** Tautan resmi penyedia pengecekan views (Apify). Satu tempat supaya tidak tersebar di UI. */
export const APIFY_LINKS = {
  console: "https://console.apify.com",
  usage: "https://console.apify.com/billing/usage",
  plan: "https://console.apify.com/billing/subscription",
  token: "https://console.apify.com/settings/integrations",
} as const;

export type ApifyUsage =
  | { status: "NO_TOKEN" }
  | { status: "REJECTED" }
  | { status: "UNAVAILABLE" }
  | {
      status: "OK";
      usedUsd: number;
      limitUsd: number;
      /** Akhir siklus tagihan (kredit diperbarui), ISO string. */
      cycleEndsAt: string | null;
    };

type LimitsResponse = {
  data?: {
    monthlyUsageCycle?: { endAt?: string };
    limits?: { maxMonthlyUsageUsd?: number };
    current?: { monthlyUsageUsd?: number };
  };
};

/**
 * Sisa kredit bulanan akun Apify (paket gratis maupun berbayar). Hanya baca, tidak menjalankan scraper
 * dan tidak memakai kredit. Tidak pernah melempar error: gagal berarti kartu menampilkan keterangan saja.
 */
export async function getApifyUsage(): Promise<ApifyUsage> {
  const token = await getSecret("APIFY_TOKEN");
  if (!token) return { status: "NO_TOKEN" };
  try {
    const res = await fetch("https://api.apify.com/v2/users/me/limits", {
      headers: { authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(6000),
      cache: "no-store",
    });
    if (res.status === 401 || res.status === 403) return { status: "REJECTED" };
    if (!res.ok) return { status: "UNAVAILABLE" };
    const body = (await res.json()) as LimitsResponse;
    const used = body.data?.current?.monthlyUsageUsd;
    const limit = body.data?.limits?.maxMonthlyUsageUsd;
    if (typeof used !== "number" || typeof limit !== "number") return { status: "UNAVAILABLE" };
    return { status: "OK", usedUsd: used, limitUsd: limit, cycleEndsAt: body.data?.monthlyUsageCycle?.endAt ?? null };
  } catch {
    return { status: "UNAVAILABLE" };
  }
}
