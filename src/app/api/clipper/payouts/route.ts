import { jsonError } from "@/lib/http";
import { guardMutation, MINUTE } from "@/lib/auth/apiGuard";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Penarikan manual dinonaktifkan: pencairan diproses otomatis secara kolektif saat tutup buku bulanan. */
export async function POST(request: Request) {
  const g = await guardMutation(request, "CLIPPER", { name: "clipper-payout", max: 5, windowMs: 60 * MINUTE });
  if (!g.ok) return g.response;

  return jsonError(
    403,
    "Penarikan manual tidak aktif. Saldo yang memenuhi batas minimal akan otomatis masuk antrean transfer setiap tanggal tutup buku.",
  );
}
