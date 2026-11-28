import { prisma } from "@/lib/prisma";
import { jsonError } from "@/lib/http";
import { MediaValidationError, readMedia } from "@/lib/storage/media";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Thumbnail kampanye boleh diakses publik karena memang ditampilkan di landing dan daftar kampanye. */
export async function GET(_request: Request, { params }: { params: Promise<{ campaignId: string }> }) {
  const { campaignId } = await params;
  const campaign = await prisma.campaign.findUnique({
    where: { id: campaignId },
    select: { thumbnailKey: true },
  });
  if (!campaign?.thumbnailKey) return jsonError(404, "Thumbnail tidak ditemukan");

  try {
    const buffer = await readMedia(campaign.thumbnailKey);
    return new Response(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": "image/webp",
        "Cache-Control": "public, max-age=3600",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (err) {
    if (err instanceof MediaValidationError) return jsonError(404, "Thumbnail tidak ditemukan");
    return jsonError(404, "Thumbnail tidak ditemukan");
  }
}
