import { revalidatePath } from "next/cache";
import { campaignSchema } from "@/lib/validations/campaign";
import { jsonError, jsonFromError, jsonOk, parseBody } from "@/lib/http";
import { guardMutation, MINUTE } from "@/lib/auth/apiGuard";
import { createCampaign } from "@/services/campaigns";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const g = await guardMutation(request, "ADMIN", { name: "admin-campaign", max: 30, windowMs: 10 * MINUTE });
  if (!g.ok) return g.response;

  const parsed = await parseBody(request, campaignSchema);
  if (!parsed.ok) return jsonError(400, parsed.message);

  try {
    const campaign = await createCampaign(parsed.data);
    revalidatePath("/");
    return jsonOk({ ok: true, id: campaign.id, message: "Kampanye dibuat" });
  } catch (err) {
    return jsonFromError(err, "admin/campaigns", "Gagal membuat kampanye");
  }
}
