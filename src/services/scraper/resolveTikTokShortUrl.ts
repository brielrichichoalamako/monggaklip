import "server-only";
import { ServiceError } from "@/lib/errors";
import { parseVideoUrl, type ParsedVideo } from "@/services/scraper/parseVideoUrl";

const SHORT_HOSTS = new Set(["vt.tiktok.com", "vm.tiktok.com"]);
const VIDEO_HOSTS = new Set(["tiktok.com", "www.tiktok.com", "m.tiktok.com"]);
const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);
const MAX_REDIRECTS = 4;
const TIMEOUT_MS = 5_000;

function isShortUrl(url: URL): boolean {
  if (SHORT_HOSTS.has(url.hostname)) return /^\/[A-Za-z0-9]+\/?$/.test(url.pathname);
  return VIDEO_HOSTS.has(url.hostname) && /^\/t\/[A-Za-z0-9]+\/?$/.test(url.pathname);
}

function isSecureUrl(url: URL): boolean {
  return url.protocol === "https:" && !url.username && !url.password && !url.port;
}

export async function resolveTikTokShortUrl(rawUrl: string): Promise<ParsedVideo | null> {
  let url: URL;
  try {
    url = new URL(rawUrl.trim());
  } catch {
    return null;
  }

  if (url.protocol === "http:") url.protocol = "https:";
  if (!isSecureUrl(url) || !isShortUrl(url)) return null;

  const signal = AbortSignal.timeout(TIMEOUT_MS);
  try {
    for (let hop = 0; hop < MAX_REDIRECTS; hop++) {
      // Periksa tujuan setiap pengalihan sebelum server mengaksesnya.
      const response = await fetch(url, { redirect: "manual", cache: "no-store", signal });
      const location = response.headers.get("location");
      await response.body?.cancel();
      if (!REDIRECT_STATUSES.has(response.status) || !location) break;

      url = new URL(location, url);
      if (!isSecureUrl(url)) break;

      if (VIDEO_HOSTS.has(url.hostname)) {
        const parsed = parseVideoUrl("TIKTOK", url.href);
        if (parsed) return parsed;
      }
      if (!isShortUrl(url)) break;
    }
  } catch {
    // Gangguan jaringan dan pengalihan yang tidak valid memakai pesan yang sama.
  }

  throw new ServiceError("Link pendek TikTok tidak dapat dibuka. Coba lagi atau gunakan link video lengkap.");
}
