import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth/session";
import { jsonError } from "@/lib/http";
import { MediaValidationError, readMedia } from "@/lib/storage/media";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Bukti transfer hanya bisa dilihat oleh admin, atau oleh pemilik payout itu sendiri.
 * Tidak ada URL publik. Respons private dan tidak di-cache.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ payoutId: string }> }) {
  const { payoutId } = await params;
  const user = await getCurrentUser();
  if (!user) return jsonError(401, "Silakan masuk terlebih dahulu");

  const payout = await prisma.payoutRequest.findUnique({
    where: { id: payoutId },
    select: { userId: true, receiptObjectKey: true },
  });
  if (!payout || !payout.receiptObjectKey) return jsonError(404, "Bukti transfer tidak ditemukan");

  const isOwner = payout.userId === user.id;
  if (!isOwner && user.role !== "ADMIN") return jsonError(404, "Bukti transfer tidak ditemukan");

  try {
    const buffer = await readMedia(payout.receiptObjectKey);
    return new Response(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": "image/webp",
        "Cache-Control": "private, no-store",
        "Content-Disposition": `inline; filename="bukti-${payoutId}.webp"`,
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (err) {
    if (err instanceof MediaValidationError) return jsonError(404, "Bukti transfer tidak ditemukan");
    console.error("[media/receipts] gagal membaca file", err);
    return jsonError(404, "Bukti transfer tidak ditemukan");
  }
}
