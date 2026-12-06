const FACEBOOK_HOSTS = new Set(["facebook.com", "www.facebook.com", "m.facebook.com", "web.facebook.com"]);

export function isFacebookUrl(url: URL): boolean {
  return FACEBOOK_HOSTS.has(url.hostname) && !url.username && !url.password && !url.port;
}

export function parseFacebookProfileUrl(url: URL): { username: string; profileUrl: string } | null {
  if (!isFacebookUrl(url)) return null;

  const path = url.pathname.replace(/\/$/, "");
  const id = path === "/profile.php"
    ? url.searchParams.get("id")
    : path.match(/^\/(?:(?:people|pages)\/[^/]+\/)?(\d+)$/)?.[1];
  if (id && /^[1-9]\d{4,24}$/.test(id)) {
    return { username: id, profileUrl: `https://www.facebook.com/profile.php?id=${id}` };
  }

  const username = path.match(/^\/([A-Za-z0-9._]{2,60})$/)?.[1]?.toLowerCase();
  if (!username || !/[a-z]/.test(username) || username.endsWith(".php")) return null;
  return { username, profileUrl: `https://www.facebook.com/${username}` };
}
