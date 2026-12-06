import type { Platform } from "@/lib/constants";
import { isFacebookUrl } from "@/lib/facebook";

export type ParsedVideo = {
  /** URL bersih yang dipakai untuk unique constraint (tanpa query tracking). */
  normalizedUrl: string;
  /** ID video di platform, dipakai scraper. */
  videoPlatformId: string;
};

const YOUTUBE_ID = /^[A-Za-z0-9_-]{11}$/;
const TIKTOK_VIDEO = /^\/@([A-Za-z0-9._]{2,24})\/video\/(\d{5,25})\/?$/;
const INSTAGRAM_CODE = /^[A-Za-z0-9_-]{5,20}$/;
const FACEBOOK_REEL = /^\/reel\/([1-9]\d{4,24})\/?$/;

/** Normalisasi URL video langsung dan ambil ID-nya tanpa mengakses jaringan. */
export function parseVideoUrl(platform: Platform, rawUrl: string): ParsedVideo | null {
  let url: URL;
  try {
    url = new URL(rawUrl.trim());
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  const host = url.hostname.toLowerCase().replace(/^www\.|^m\./, "");

  if (platform === "YOUTUBE") {
    if (host === "youtu.be") {
      const id = url.pathname.split("/").filter(Boolean)[0] ?? "";
      return YOUTUBE_ID.test(id) ? build(`https://www.youtube.com/shorts/${id}`, id) : null;
    }
    if (host !== "youtube.com") return null;

    const shorts = url.pathname.match(/^\/shorts\/([A-Za-z0-9_-]{11})\/?$/);
    if (shorts?.[1]) return build(`https://www.youtube.com/shorts/${shorts[1]}`, shorts[1]);

    const watchId = url.searchParams.get("v") ?? "";
    if (url.pathname === "/watch" && YOUTUBE_ID.test(watchId)) {
      return build(`https://www.youtube.com/watch?v=${watchId}`, watchId);
    }
    return null;
  }

  if (platform === "TIKTOK") {
    if (host !== "tiktok.com") return null;
    const m = url.pathname.match(TIKTOK_VIDEO);
    if (!m?.[1] || !m[2]) return null;
    return build(`https://www.tiktok.com/@${m[1]}/video/${m[2]}`, m[2]);
  }

  if (platform === "FACEBOOK") {
    if (!isFacebookUrl(url)) return null;
    const id = url.pathname.match(FACEBOOK_REEL)?.[1];
    return id ? build(`https://www.facebook.com/reel/${id}`, id) : null;
  }

  // INSTAGRAM
  if (host !== "instagram.com") return null;
  const m = url.pathname.match(/^\/(reel|reels|p)\/([A-Za-z0-9_-]+)\/?$/);
  if (!m?.[2] || !INSTAGRAM_CODE.test(m[2])) return null;
  return build(`https://www.instagram.com/reel/${m[2]}/`, m[2]);
}

function build(normalizedUrl: string, videoPlatformId: string): ParsedVideo {
  return { normalizedUrl, videoPlatformId };
}
