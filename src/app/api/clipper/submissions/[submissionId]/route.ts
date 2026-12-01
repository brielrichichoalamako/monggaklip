import { jsonFromError, jsonOk } from "@/lib/http";
import { guardMutation, MINUTE } from "@/lib/auth/apiGuard";
import { withdrawSubmission } from "@/services/submissions";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Clipper menarik setoran yang masih menunggu review. */
export async function DELETE(request: Request, { params }: { params: Promise<{ submissionId: string }> }) {
  const g = await guardMutation(request, "CLIPPER", { name: "clipper-submission-delete", max: 30, windowMs: 60 * MINUTE });
  if (!g.ok) return g.response;

  const { submissionId } = await params;
  try {
    await withdrawSubmission(g.user.id, submissionId);
    return jsonOk({ ok: true, message: "Setoran ditarik" });
  } catch (err) {
    return jsonFromError(err, "clipper/submissions/delete", "Gagal menarik setoran");
  }
}
