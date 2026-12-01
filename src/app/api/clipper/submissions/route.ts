import { submissionCreateSchema } from "@/lib/validations/submission";
import { jsonError, jsonFromError, jsonOk, parseBody } from "@/lib/http";
import { guardMutation, MINUTE } from "@/lib/auth/apiGuard";
import { createSubmission } from "@/services/submissions";
import { checkSubmissionOnSubmit } from "@/services/viewSyncEngine";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const g = await guardMutation(request, "CLIPPER", { name: "clipper-submit", max: 30, windowMs: 60 * MINUTE });
  if (!g.ok) return g.response;

  const parsed = await parseBody(request, submissionCreateSchema);
  if (!parsed.ok) return jsonError(400, parsed.message);

  try {
    const submission = await createSubmission(g.user.id, parsed.data);
    // Sinkronisasi otomatis: cek views sekarang juga, tanpa membuat clipper menunggu. Aman: tidak pernah melempar error.
    void checkSubmissionOnSubmit(submission.id);
    return jsonOk({ ok: true, message: "Link video disetor. Admin akan mereview dalam 1x24 jam." });
  } catch (err) {
    return jsonFromError(err, "clipper/submissions", "Gagal menyetor video");
  }
}
