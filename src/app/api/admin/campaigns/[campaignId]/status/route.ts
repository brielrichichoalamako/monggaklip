import { revalidatePath } from "next/cache";
import { campaignStatusSchema } from "@/lib/validations/campaign";
import { jsonError, jsonFromError, jsonOk, parseBody } from "@/lib/http";
import { guardMutation, MINUTE } from "@/lib/auth/apiGuard";
import { CAMPAIGN_STATUS_LABELS } from "@/lib/constants";
import { setCampaignStatus } from "@/services/campaigns";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request, { params }: { params: Promise<{ campaignId: string }> }) {
  const g = await guardMutation(request, "ADMIN", { name: "admin-campaign", max: 60, windowMs: 10 * MINUTE });
  if (!g.ok) return g.response;

  const { campaignId } = await params;
  const parsed = await parseBody(request, campaignStatusSchema);
  if (!parsed.ok) return jsonError(400, parsed.message);

  try {
    const campaign = await setCampaignStatus(campaignId, parsed.data.status);
    revalidatePath("/");
    return jsonOk({ ok: true, message: `Status kampanye: ${CAMPAIGN_STATUS_LABELS[campaign.status]}` });
  } catch (err) {
    return jsonFromError(err, "admin/campaigns/status", "Gagal mengubah status kampanye");
  }
}
