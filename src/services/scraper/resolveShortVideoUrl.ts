import "server-only";
import { PLATFORM_LABELS, type Platform } from "@/lib/constants";
import { ServiceError } from "@/lib/errors";
import { isFacebookUrl } from "@/lib/facebook";
import { parseVideoUrl, type ParsedVideo } from "@/services/scraper/parseVideoUrl";

const TIKTOK_SHORT_HOSTS = new Set(["vt.tiktok.com", "vm.tiktok.com"]);
const TIKTOK_VIDEO_HOSTS = new Set(["tiktok.com", "www.tiktok.com", "m.tiktok.com"]);
const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);
const MAX_REDIRECTS = 4;
const TIMEOUT_MS = 5_000;

function isShortUrl(platform: "TIKTOK" | "FACEBOOK", url: URL): boolean {
  if (platform === "FACEBOOK") {
    if (url.hostname === "fb.watch") return /^\/[A-Za-z0-9_-]+\/?$/.test(url.pathname);
    return isFacebookUrl(url) && /^\/share\/r\/[A-Za-z0-9_-]+\/?$/.test(url.pathname);
  }

  if (TIKTOK_SHORT_HOSTS.has(url.hostname)) return /^\/[A-Za-z0-9]+\/?$/.test(url.pathname);
  return TIKTOK_VIDEO_HOSTS.has(url.hostname) && /^\/t\/[A-Za-z0-9]+\/?$/.test(url.pathname);
}

function isSecureUrl(url: URL): boolean {
  return url.protocol === "https:" && !url.username && !url.password && !url.port;
}

export async function resolveShortVideoUrl(platform: Platform, rawUrl: string): Promise<ParsedVideo | null> {
  if (platform !== "TIKTOK" && platform !== "FACEBOOK") return null;

  let url: URL;
  try {
    url = new URL(rawUrl.trim());
  } catch {
    return null;
  }

  if (url.protocol === "http:") url.protocol = "https:";
  if (!isSecureUrl(url) || !isShortUrl(platform, url)) return null;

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

      const parsed = parseVideoUrl(platform, url.href);
      if (parsed) return parsed;
      if (!isShortUrl(platform, url)) break;
    }
  } catch {
    // Gangguan jaringan dan pengalihan yang tidak valid memakai pesan yang sama.
  }

  throw new ServiceError(`Link pendek ${PLATFORM_LABELS[platform]} tidak dapat dibuka. Coba lagi atau gunakan link video lengkap.`);
}
