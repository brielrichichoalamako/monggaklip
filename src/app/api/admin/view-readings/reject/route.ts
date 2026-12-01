import { rejectReadingsSchema } from "@/lib/validations/viewReading";
import { jsonError, jsonFromError, jsonOk, parseBody } from "@/lib/http";
import { guardMutation, MINUTE } from "@/lib/auth/apiGuard";
import { rejectReadings } from "@/services/viewReadings";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Admin menolak views hasil scraper. Saldo clipper tidak berubah. */
export async function POST(request: Request) {
  const g = await guardMutation(request, "ADMIN", { name: "admin-reject-readings", max: 60, windowMs: 10 * MINUTE });
  if (!g.ok) return g.response;

  const parsed = await parseBody(request, rejectReadingsSchema);
  if (!parsed.ok) return jsonError(400, parsed.message);

  try {
    const count = await rejectReadings(parsed.data.ids, g.user.id, parsed.data.note);
    if (count === 0) return jsonError(409, "Views ini sudah diproses sebelumnya");
    return jsonOk({ ok: true, message: `${count} pembacaan ditolak`, count });
  } catch (err) {
    return jsonFromError(err, "admin/view-readings/reject", "Gagal menolak views");
  }
}
