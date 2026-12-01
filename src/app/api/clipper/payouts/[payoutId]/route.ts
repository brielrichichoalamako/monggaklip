import { jsonError } from "@/lib/http";
import { guardMutation, MINUTE } from "@/lib/auth/apiGuard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Pembatalan manual dinonaktifkan karena antrean transfer dibuat otomatis secara kolektif saat tutup buku. */
export async function DELETE(request: Request) {
  const g = await guardMutation(request, "CLIPPER", { name: "clipper-payout-cancel", max: 20, windowMs: 60 * MINUTE });
  if (!g.ok) return g.response;

  return jsonError(
    403,
    "Antrean pencairan otomatis tidak dapat dibatalkan sendiri. Hubungi admin jika ada perubahan rekening.",
  );
}
