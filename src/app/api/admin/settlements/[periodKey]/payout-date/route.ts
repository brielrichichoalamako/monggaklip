import { revalidatePath } from "next/cache";
import { payoutDateChangeSchema } from "@/lib/validations/settlement";
import { jsonError, jsonFromError, jsonOk, parseBody } from "@/lib/http";
import { guardMutation, MINUTE } from "@/lib/auth/apiGuard";
import { formatDate } from "@/lib/format";
import { periodLabel } from "@/lib/period";
import { updatePeriodPayoutDate } from "@/services/settlements";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request, { params }: { params: Promise<{ periodKey: string }> }) {
  const g = await guardMutation(request, "ADMIN", { name: "admin-settlement-payout-date", max: 30, windowMs: 10 * MINUTE });
  if (!g.ok) return g.response;

  const { periodKey } = await params;
  const parsed = await parseBody(request, payoutDateChangeSchema);
  if (!parsed.ok) return jsonError(400, parsed.message);

  try {
    const res = await updatePeriodPayoutDate(periodKey, parsed.data.payoutDate, parsed.data.reason, g.user.id);
    revalidatePath("/admin/settlements");
    return jsonOk({
      ok: true,
      message: `Target transfer ${periodLabel(periodKey)} diubah dari ${formatDate(res.fromDate)} ke ${formatDate(res.toDate)}.`,
    });
  } catch (err) {
    return jsonFromError(err, "admin/settlements/payout-date", "Gagal mengubah tanggal transfer");
  }
}
