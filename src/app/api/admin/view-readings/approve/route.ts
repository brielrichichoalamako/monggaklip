import { approveReadingsSchema } from "@/lib/validations/viewReading";
import { jsonError, jsonFromError, jsonOk, parseBody } from "@/lib/http";
import { guardMutation, MINUTE } from "@/lib/auth/apiGuard";
import { formatIDR } from "@/lib/finance";
import { approveReadings } from "@/services/viewReadings";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Admin menyetujui views hasil scraper. Saldo clipper bertambah hanya setelah ini dipanggil. */
export async function POST(request: Request) {
  const g = await guardMutation(request, "ADMIN", { name: "admin-approve-readings", max: 60, windowMs: 10 * MINUTE });
  if (!g.ok) return g.response;

  const parsed = await parseBody(request, approveReadingsSchema);
  if (!parsed.ok) return jsonError(400, parsed.message);

  try {
    const summary = await approveReadings(parsed.data.ids, g.user.id);
    const parts = [`${summary.approved} disetujui (${formatIDR(summary.totalEarnings)})`];
    if (summary.expired) parts.push(`${summary.expired} kedaluwarsa`);
    if (summary.skipped) parts.push(`${summary.skipped} sudah diproses`);
    if (summary.failed.length) parts.push(`${summary.failed.length} gagal`);

    if (summary.approved === 0 && summary.failed.length > 0) {
      return jsonError(400, summary.failed[0]?.message ?? "Gagal menyetujui views", { summary });
    }
    return jsonOk({ ok: true, message: parts.join(", "), summary });
  } catch (err) {
    return jsonFromError(err, "admin/view-readings/approve", "Gagal menyetujui views");
  }
}
