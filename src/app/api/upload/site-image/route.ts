import { jsonError, jsonOk } from "@/lib/http";
import { guardMutation, MINUTE } from "@/lib/auth/apiGuard";
import { MediaValidationError, saveReceiptImage } from "@/lib/storage/media";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Admin mengunggah gambar landing/logo. Object key dikirim bersama form konten. */
export async function POST(request: Request) {
  const g = await guardMutation(request, "ADMIN", { name: "upload-site-image", max: 60, windowMs: 60 * MINUTE });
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
    const saved = await saveReceiptImage(new Uint8Array(await file.arrayBuffer()), "site");
    return jsonOk({ ok: true, objectKey: saved.objectKey, width: saved.width, height: saved.height });
  } catch (err) {
    if (err instanceof MediaValidationError) return jsonError(400, err.message);
    console.error("[upload/site-image] gagal", err);
    return jsonError(500, "Gagal menyimpan gambar. Coba lagi.");
  }
}
