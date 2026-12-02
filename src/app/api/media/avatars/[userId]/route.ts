import { prisma } from "@/lib/prisma";
import { jsonError } from "@/lib/http";
import { MediaValidationError, readMedia } from "@/lib/storage/media";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Foto profil user (admin & clipper). */
export async function GET(_request: Request, { params }: { params: Promise<{ userId: string }> }) {
  const { userId } = await params;
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { image: true },
  });
  if (!user?.image || !user.image.startsWith("avatars/")) {
    return jsonError(404, "Foto profil tidak ditemukan");
  }

  try {
    const buffer = await readMedia(user.image);
    return new Response(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": "image/webp",
        "Cache-Control": "public, max-age=3600",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (err) {
    if (err instanceof MediaValidationError) return jsonError(404, "Foto profil tidak ditemukan");
    return jsonError(404, "Foto profil tidak ditemukan");
  }
}
