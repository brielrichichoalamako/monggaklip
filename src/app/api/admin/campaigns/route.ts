import { revalidatePath } from "next/cache";
import { campaignDraftSchema, campaignSchema } from "@/lib/validations/campaign";
import { jsonError, jsonFromError, jsonOk } from "@/lib/http";
import { guardMutation, MINUTE } from "@/lib/auth/apiGuard";
import { createCampaign } from "@/services/campaigns";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const g = await guardMutation(request, "ADMIN", { name: "admin-campaign", max: 30, windowMs: 10 * MINUTE });
  if (!g.ok) return g.response;

  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return jsonError(400, "Data permintaan tidak valid");
  }

  const mode = raw && typeof raw === "object" && (raw as { status?: unknown }).status === "DRAFT" ? "DRAFT" : "ACTIVE";
  const parsed = mode === "DRAFT" ? campaignDraftSchema.safeParse(raw) : campaignSchema.safeParse(raw);
  if (!parsed.success) {
    return jsonError(400, parsed.error.issues[0]?.message ?? "Data tidak valid");
  }

  try {
    const campaign = await createCampaign(parsed.data, mode);
    if (mode === "ACTIVE") revalidatePath("/");
    return jsonOk({
      ok: true,
      id: campaign.id,
      status: campaign.status,
      message: mode === "DRAFT" ? "Draft kampanye disimpan" : "Kampanye dibuat dan aktif",
    });
  } catch (err) {
    return jsonFromError(err, "admin/campaigns", "Gagal membuat kampanye");
  }
}
