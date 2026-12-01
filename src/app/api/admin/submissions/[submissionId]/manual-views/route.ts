import { manualViewsSchema } from "@/lib/validations/submission";
import { getApiUser } from "@/lib/auth/session";
import { jsonError, jsonOk, parseBody } from "@/lib/http";
import { applyViewUpdate } from "@/services/viewUpdate";
import { expirePendingReadings } from "@/services/viewReadings";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Admin mengisi views secara manual (fallback saat scraper mati atau kuota habis).
 * Tidak memotong kuota scraper. Tercatat di ViewSnapshot dengan source ADMIN_MANUAL.
 */
export async function POST(request: Request, { params }: { params: Promise<{ submissionId: string }> }) {
  const admin = await getApiUser("ADMIN");
  if (!admin) return jsonError(403, "Hanya admin yang bisa mengisi views manual");

  const { submissionId } = await params;
  const parsed = await parseBody(request, manualViewsSchema.omit({ submissionId: true }));
  if (!parsed.ok) return jsonError(400, parsed.message);

  try {
    const result = await applyViewUpdate({
      submissionId,
      latestViews: parsed.data.recordedViews,
      source: "ADMIN_MANUAL",
    });
    // Angka admin menggantikan hasil scraper yang masih menunggu persetujuan.
    await expirePendingReadings(submissionId, "Digantikan input views manual oleh admin");
    return jsonOk({ ok: true, result });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Gagal menyimpan views";
    return jsonError(400, message);
  }
}
