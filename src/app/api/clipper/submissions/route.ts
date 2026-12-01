import { submissionCreateSchema } from "@/lib/validations/submission";
import { jsonError, jsonFromError, jsonOk, parseBody } from "@/lib/http";
import { guardMutation, MINUTE } from "@/lib/auth/apiGuard";
import { createSubmission } from "@/services/submissions";
import { checkSubmissionOnSubmit } from "@/services/viewSyncEngine";
import { formatInt } from "@/lib/finance";
import { SUBMIT_CHECK_WAIT_MS } from "@/lib/constants";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const g = await guardMutation(request, "CLIPPER", { name: "clipper-submit", max: 30, windowMs: 60 * MINUTE });
  if (!g.ok) return g.response;

  const parsed = await parseBody(request, submissionCreateSchema);
  if (!parsed.ok) return jsonError(400, parsed.message);

  try {
    const submission = await createSubmission(g.user.id, parsed.data);
    // Cek views sekarang juga dan tunggu hasilnya (dibatasi waktu), supaya views langsung tampil tanpa refresh.
    // Bila scraper lambat, pengecekan tetap berjalan di latar belakang. Aman: tidak pernah melempar error.
    const check = await Promise.race([
      checkSubmissionOnSubmit(submission.id),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), SUBMIT_CHECK_WAIT_MS)),
    ]);
    const message =
      check && check.checked
        ? `Link video disetor. Terbaca ${formatInt(check.views)} views. Admin akan mereview dalam 1x24 jam.`
        : "Link video disetor. Admin akan mereview dalam 1x24 jam.";
    return jsonOk({ ok: true, message });
  } catch (err) {
    return jsonFromError(err, "clipper/submissions", "Gagal menyetor video");
  }
}
