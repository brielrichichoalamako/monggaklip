import { prisma } from "@/lib/prisma";
import { getApiUser } from "@/lib/auth/session";
import { jsonError } from "@/lib/http";
import { MediaValidationError, readMedia } from "@/lib/storage/media";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Thumbnail kampanye publik boleh diakses siapa saja; thumbnail kampanye DRAFT hanya untuk admin. */
export async function GET(_request: Request, { params }: { params: Promise<{ campaignId: string }> }) {
  const { campaignId } = await params;
  const campaign = await prisma.campaign.findUnique({
    where: { id: campaignId },
    select: { thumbnailKey: true, status: true },
  });
  if (!campaign?.thumbnailKey) return jsonError(404, "Thumbnail tidak ditemukan");
  if (campaign.status === "DRAFT") {
    const admin = await getApiUser("ADMIN");
    if (!admin) return jsonError(404, "Thumbnail tidak ditemukan");
  }

  try {
    const buffer = await readMedia(campaign.thumbnailKey);
    return new Response(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": "image/webp",
        "Cache-Control": campaign.status === "DRAFT" ? "private, no-store" : "public, max-age=3600",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (err) {
    if (err instanceof MediaValidationError) return jsonError(404, "Thumbnail tidak ditemukan");
    return jsonError(404, "Thumbnail tidak ditemukan");
  }
}
