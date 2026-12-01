import { holdReadingsSchema } from "@/lib/validations/viewReading";
import { jsonError, jsonFromError, jsonOk, parseBody } from "@/lib/http";
import { guardMutation, MINUTE } from "@/lib/auth/apiGuard";
import { holdReadings } from "@/services/viewReadings";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Admin menahan pembacaan: belum disetujui, dan sync tidak membaca ulang video ini. Saldo tidak berubah. */
export async function POST(request: Request) {
  const g = await guardMutation(request, "ADMIN", { name: "admin-hold-readings", max: 60, windowMs: 10 * MINUTE });
  if (!g.ok) return g.response;

  const parsed = await parseBody(request, holdReadingsSchema);
  if (!parsed.ok) return jsonError(400, parsed.message);

  try {
    const count = await holdReadings(parsed.data.ids, g.user.id, parsed.data.note);
    if (count === 0) return jsonError(409, "Views ini sudah diproses atau sudah ditahan");
    return jsonOk({ ok: true, message: `${count} video ditahan`, count });
  } catch (err) {
    return jsonFromError(err, "admin/view-readings/hold", "Gagal menahan views");
  }
}
