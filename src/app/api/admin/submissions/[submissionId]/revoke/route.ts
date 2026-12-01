import { revalidatePath } from "next/cache";
import { submissionRevokeSchema } from "@/lib/validations/submission";
import { jsonError, jsonFromError, jsonOk, parseBody } from "@/lib/http";
import { guardMutation, MINUTE } from "@/lib/auth/apiGuard";
import { formatIDR, formatInt } from "@/lib/finance";
import { revokeApprovedSubmission } from "@/services/submissions";
import { notifySubmissionReviewed } from "@/services/notifications";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request, { params }: { params: Promise<{ submissionId: string }> }) {
  const g = await guardMutation(request, "ADMIN", { name: "admin-revoke-submission", max: 120, windowMs: 10 * MINUTE });
  if (!g.ok) return g.response;

  const { submissionId } = await params;
  const parsed = await parseBody(request, submissionRevokeSchema);
  if (!parsed.ok) return jsonError(400, parsed.message);

  try {
    const res = await revokeApprovedSubmission(submissionId, parsed.data.reason);
    await notifySubmissionReviewed({
      clipper: res.clipper,
      campaignTitle: res.campaign.title,
      videoUrl: res.videoUrl,
      approved: false,
      reason: res.rejectionReason,
    });
    revalidatePath("/admin/submissions");
    revalidatePath("/admin/settlements");
    revalidatePath("/admin/views");

    const voidNote =
      res.voidedEarnings > 0
        ? ` ${formatInt(res.voidedViews)} views (${formatIDR(res.voidedEarnings)}) periode berjalan dihanguskan dan dikembalikan ke budget kampanye.`
        : " Tidak ada pendapatan periode berjalan yang perlu dihanguskan.";
    return jsonOk({ ok: true, message: `Setoran dicabut.${voidNote}`, result: res });
  } catch (err) {
    return jsonFromError(err, "admin/submissions/revoke", "Gagal mencabut setoran");
  }
}
