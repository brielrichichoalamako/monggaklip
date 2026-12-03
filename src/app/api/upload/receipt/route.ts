import { jsonError, jsonOk } from "@/lib/http";
import { guardMutation, MINUTE } from "@/lib/auth/apiGuard";
import { MediaValidationError, saveReceiptImage } from "@/lib/storage/media";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Admin mengunggah bukti transfer. Respons berisi object key untuk dikirim saat menyetujui payout. */
export async function POST(request: Request) {
  const g = await guardMutation(request, "ADMIN", { name: "upload-receipt", max: 60, windowMs: 60 * MINUTE });
  if (!g.ok) return g.response;

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return jsonError(400, "Permintaan harus multipart/form-data");
  }

  const file = form.get("file");
  if (!(file instanceof File)) return jsonError(400, "Field file wajib diisi");

  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    const saved = await saveReceiptImage(bytes, "receipts");
    return jsonOk({ ok: true, objectKey: saved.objectKey, bytes: saved.bytes, width: saved.width, height: saved.height });
  } catch (err) {
    if (err instanceof MediaValidationError) return jsonError(400, err.message);
    console.error("[upload/receipt] gagal", err);
    return jsonError(500, "Gagal menyimpan file. Coba lagi.");
  }
}
