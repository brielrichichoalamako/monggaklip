import { submissionReviewBodySchema } from "@/lib/validations/submission";
import { jsonError, jsonFromError, jsonOk, parseBody } from "@/lib/http";
import { guardMutation, MINUTE } from "@/lib/auth/apiGuard";
import { reviewSubmission } from "@/services/submissions";
import { notifySubmissionReviewed } from "@/services/notifications";
import { scrapeOnApprove } from "@/services/viewSyncEngine";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request, { params }: { params: Promise<{ submissionId: string }> }) {
  const g = await guardMutation(request, "ADMIN", { name: "admin-review", max: 300, windowMs: 10 * MINUTE });
  if (!g.ok) return g.response;

  const { submissionId } = await params;
  const parsed = await parseBody(request, submissionReviewBodySchema);
  if (!parsed.ok) return jsonError(400, parsed.message);

  try {
    const result = await reviewSubmission(submissionId, parsed.data);
    const approved = parsed.data.action === "APPROVE";
    // Setelah disetujui, ambil views sekali di latar belakang agar langsung masuk antrean verifikasi.
    if (approved) void scrapeOnApprove(submissionId);
    await notifySubmissionReviewed({
      clipper: result.clipper,
      campaignTitle: result.campaign.title,
      videoUrl: result.videoUrl,
      approved,
      reason: result.rejectionReason,
    });
    return jsonOk({ ok: true, message: approved ? "Setoran disetujui" : "Setoran ditolak" });
  } catch (err) {
    return jsonFromError(err, "admin/submissions/review", "Gagal menyimpan review");
  }
}
