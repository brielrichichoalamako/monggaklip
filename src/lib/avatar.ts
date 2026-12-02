/**
 * Helper SSOT untuk mengubah nilai `User.image` (object key `avatars/...` atau URL eksternal)
 * menjadi URL gambar siap pakai di `<img>`.
 */
export function resolveAvatarUrl(image: string | null | undefined, userId: string): string | null {
  if (!image) return null;
  if (image.startsWith("avatars/")) {
    return `/api/media/avatars/${userId}?v=${encodeURIComponent(image)}`;
  }
  if (image.startsWith("https://") || image.startsWith("http://")) {
    return image;
  }
  return null;
}

export function getInitials(name: string): string {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() ?? "")
      .join("") || "U"
  );
}
