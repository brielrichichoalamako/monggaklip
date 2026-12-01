import { revalidatePath } from "next/cache";
import { campaignSchema } from "@/lib/validations/campaign";
import { jsonError, jsonFromError, jsonOk, parseBody } from "@/lib/http";
import { guardMutation, MINUTE } from "@/lib/auth/apiGuard";
import { deleteCampaign, updateCampaign } from "@/services/campaigns";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function PATCH(request: Request, { params }: { params: Promise<{ campaignId: string }> }) {
  const g = await guardMutation(request, "ADMIN", { name: "admin-campaign", max: 60, windowMs: 10 * MINUTE });
  if (!g.ok) return g.response;

  const { campaignId } = await params;
  const parsed = await parseBody(request, campaignSchema);
  if (!parsed.ok) return jsonError(400, parsed.message);

  try {
    await updateCampaign(campaignId, parsed.data);
    revalidatePath("/");
    return jsonOk({ ok: true, message: "Kampanye disimpan" });
  } catch (err) {
    return jsonFromError(err, "admin/campaigns/update", "Gagal menyimpan kampanye");
  }
}

export async function DELETE(request: Request, { params }: { params: Promise<{ campaignId: string }> }) {
  const g = await guardMutation(request, "ADMIN", { name: "admin-campaign-delete", max: 30, windowMs: 10 * MINUTE });
  if (!g.ok) return g.response;

  const { campaignId } = await params;
  try {
    await deleteCampaign(campaignId);
    revalidatePath("/");
    return jsonOk({ ok: true, message: "Kampanye dihapus" });
  } catch (err) {
    return jsonFromError(err, "admin/campaigns/delete", "Gagal menghapus kampanye");
  }
}
