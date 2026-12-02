import { revalidatePath } from "next/cache";
import { jsonError, jsonFromError, jsonOk, parseBody } from "@/lib/http";
import { guardMutation, MINUTE } from "@/lib/auth/apiGuard";
import { formatIDR } from "@/lib/finance";
import { periodLabel } from "@/lib/period";
import { closePeriodSchema } from "@/lib/validations/settlement";
import { closePeriod } from "@/services/settlements";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request, { params }: { params: Promise<{ periodKey: string }> }) {
  const g = await guardMutation(request, "ADMIN", { name: "admin-settlement", max: 10, windowMs: 10 * MINUTE });
  if (!g.ok) return g.response;

  const { periodKey } = await params;
  const parsed = await parseBody(request, closePeriodSchema);
  if (!parsed.ok) return jsonError(400, parsed.message);

  try {
    const summary = await closePeriod(periodKey, g.user.id, new Date(), { early: parsed.data.early });
    revalidatePath("/admin/settlements");
    revalidatePath("/admin/settings");
    revalidatePath("/dashboard/wallet");
    const label = periodLabel(periodKey);
    const payoutNote =
      summary.payoutsCreated > 0
        ? ` ${summary.payoutsCreated} antrean transfer dibuat (${formatIDR(summary.payoutTotalAmount)}).`
        : "";
    const rolloverTotal = summary.rolloverMinAmount + summary.rolloverNoBank;
    const rolloverNote = rolloverTotal > 0 ? ` ${rolloverTotal} clipper rollover ke periode berikutnya.` : "";
    const message = summary.closed
      ? `Buku ${label} ditutup. ${formatIDR(summary.totalAmount)} masuk ke saldo ${summary.settledClippers} clipper.${payoutNote}${rolloverNote}`
      : `${summary.settledClippers} clipper selesai, ${summary.failed.length} gagal. Jalankan tutup buku lagi untuk melanjutkan.`;
    return jsonOk({ ok: true, message, summary });
  } catch (err) {
    return jsonFromError(err, "admin/settlements/close", "Gagal menutup buku");
  }
}
