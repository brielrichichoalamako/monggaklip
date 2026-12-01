import { resumeReadingsSchema } from "@/lib/validations/viewReading";
import { jsonError, jsonFromError, jsonOk, parseBody } from "@/lib/http";
import { guardMutation, MINUTE } from "@/lib/auth/apiGuard";
import { resumeReadings } from "@/services/viewReadings";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Admin melanjutkan video yang ditahan: views dibaca ulang di sync berikutnya. Saldo tidak berubah. */
export async function POST(request: Request) {
  const g = await guardMutation(request, "ADMIN", { name: "admin-resume-readings", max: 60, windowMs: 10 * MINUTE });
  if (!g.ok) return g.response;

  const parsed = await parseBody(request, resumeReadingsSchema);
  if (!parsed.ok) return jsonError(400, parsed.message);

  try {
    const count = await resumeReadings(parsed.data.ids, g.user.id);
    if (count === 0) return jsonError(409, "Tidak ada video yang sedang ditahan");
    return jsonOk({ ok: true, message: `${count} video dilanjutkan, views dibaca ulang di sync berikutnya`, count });
  } catch (err) {
    return jsonFromError(err, "admin/view-readings/resume", "Gagal melanjutkan");
  }
}
