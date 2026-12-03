import { revalidatePath } from "next/cache";
import { campaignDraftSchema, campaignSchema } from "@/lib/validations/campaign";
import { jsonError, jsonFromError, jsonOk } from "@/lib/http";
import { guardMutation, MINUTE } from "@/lib/auth/apiGuard";
import { prisma } from "@/lib/prisma";
import { deleteCampaign, updateCampaign } from "@/services/campaigns";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function PATCH(request: Request, { params }: { params: Promise<{ campaignId: string }> }) {
  const g = await guardMutation(request, "ADMIN", { name: "admin-campaign", max: 60, windowMs: 10 * MINUTE });
  if (!g.ok) return g.response;

  const { campaignId } = await params;
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return jsonError(400, "Data permintaan tidak valid");
  }

  const existing = await prisma.campaign.findUnique({ where: { id: campaignId }, select: { status: true } });
  if (!existing) return jsonError(404, "Kampanye tidak ditemukan");

  const requestedStatus =
    raw && typeof raw === "object" && ((raw as { status?: unknown }).status === "DRAFT" || (raw as { status?: unknown }).status === "ACTIVE")
      ? ((raw as { status: "DRAFT" | "ACTIVE" }).status)
      : undefined;

  if (requestedStatus === "DRAFT" && existing.status !== "DRAFT") {
    return jsonError(400, "Kampanye yang sudah dipublikasikan tidak bisa dikembalikan ke draft");
  }

  const savingDraft = existing.status === "DRAFT" && requestedStatus !== "ACTIVE";
  const parsed = savingDraft ? campaignDraftSchema.safeParse(raw) : campaignSchema.safeParse(raw);
  if (!parsed.success) {
    return jsonError(400, parsed.error.issues[0]?.message ?? "Data tidak valid");
  }

  try {
    const targetStatus = existing.status === "DRAFT" ? (requestedStatus ?? "DRAFT") : undefined;
    const updated = await updateCampaign(campaignId, parsed.data, { targetStatus });
    if (updated.status !== "DRAFT") revalidatePath("/");
    const message =
      existing.status === "DRAFT" && updated.status === "ACTIVE"
        ? "Kampanye dipublikasikan dan aktif"
        : updated.status === "DRAFT"
          ? "Draft kampanye disimpan"
          : "Kampanye disimpan";
    return jsonOk({ ok: true, status: updated.status, message });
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
