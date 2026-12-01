import { jsonError } from "@/lib/http";
import { SITE_IMAGE_KEY_PATTERN } from "@/lib/siteContent/schema";
import { readMedia } from "@/lib/storage/media";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Gambar landing dan logo bersifat publik. Hanya key berawalan `site/` yang dilayani. */
export async function GET(request: Request) {
  const key = new URL(request.url).searchParams.get("key") ?? "";
  if (!SITE_IMAGE_KEY_PATTERN.test(key)) return jsonError(404, "Gambar tidak ditemukan");

  try {
    const buffer = await readMedia(key);
    return new Response(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": "image/webp",
        // Nama file acak per unggahan, jadi isinya tidak pernah berubah.
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return jsonError(404, "Gambar tidak ditemukan");
  }
}
