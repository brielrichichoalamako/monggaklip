import { manualViewsSchema } from "@/lib/validations/submission";
import { guardMutation, MINUTE } from "@/lib/auth/apiGuard";
import { jsonError, jsonFromError, jsonOk, parseBody } from "@/lib/http";
import { applyViewUpdate } from "@/services/viewUpdate";
import { expirePendingReadings } from "@/services/viewReadings";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Admin mengisi views secara manual (fallback saat scraper mati atau kuota habis).
 * Tidak memotong kuota scraper. Tercatat di ViewSnapshot dengan source ADMIN_MANUAL.
 */
export async function POST(request: Request, { params }: { params: Promise<{ submissionId: string }> }) {
  const g = await guardMutation(request, "ADMIN", { name: "admin-manual-views", max: 120, windowMs: 10 * MINUTE });
  if (!g.ok) return g.response;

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
    return jsonFromError(err, "admin/manual-views", "Gagal menyimpan views");
  }
}
