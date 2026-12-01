import { getApiUser } from "@/lib/auth/session";
import { jsonError, jsonOk } from "@/lib/http";
import { getAdminBadges, getClipperBadges } from "@/services/navBadges";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Angka penanda sidebar milik pengguna yang sedang masuk. Dipanggil berkala oleh BadgesProvider.
 * Klien menyebut peran halaman yang sedang dibuka (?role=). Jika sesi sudah berganti peran (misalnya login
 * sebagai clipper di tab lain), jawabannya ditolak supaya angka milik peran lain tidak menimpa penanda halaman ini.
 */
export async function GET(request: Request) {
  const user = await getApiUser();
  if (!user) return jsonError(401, "Belum masuk");
  const expected = new URL(request.url).searchParams.get("role");
  if (expected && expected !== user.role) return jsonError(409, "Peran sesi berbeda dari halaman ini");
  const badges = user.role === "ADMIN" ? await getAdminBadges() : await getClipperBadges(user.id);
  return jsonOk({ ok: true, badges }, { headers: { "Cache-Control": "no-store" } });
}
