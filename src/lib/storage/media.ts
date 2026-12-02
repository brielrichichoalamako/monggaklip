import "server-only";
import { randomBytes } from "node:crypto";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { del as blobDel, get as blobGet, put as blobPut } from "@vercel/blob";
import { getMediaRoot } from "@/lib/env";
import { RECEIPT_ALLOWED_MIME, RECEIPT_MAX_BYTES, RECEIPT_MAX_DIMENSION } from "@/lib/constants";

/**
 * Penyimpanan media lokal di MEDIA_ROOT (di luar folder deploy).
 * Database hanya menyimpan object key relatif, misalnya `receipts/2026/11/ab12.webp`.
 * Tidak ada URL publik untuk bukti transfer; akses lewat route yang memeriksa session.
 */

/** Di Vercel (disk sementara) media disimpan di Vercel Blob; lokal/Hostinger tetap pakai disk. */
function blobEnabled(): boolean {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN);
}

/** Hanya folder dan karakter yang diizinkan. Mencegah path traversal dari input. */
const OBJECT_KEY_PATTERN = /^(receipts|campaigns|site|avatars)\/\d{4}\/\d{2}\/[a-f0-9]{32}\.webp$/;

export class MediaValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "MediaValidationError";
  }
}

/** Deteksi tipe dari byte awal, bukan dari header Content-Type yang bisa dipalsukan. */
export function sniffImageMime(buf: Uint8Array): (typeof RECEIPT_ALLOWED_MIME)[number] | null {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "image/jpeg";
  if (
    buf.length >= 8 &&
    buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47 &&
    buf[4] === 0x0d && buf[5] === 0x0a && buf[6] === 0x1a && buf[7] === 0x0a
  ) {
    return "image/png";
  }
  if (
    buf.length >= 12 &&
    buf[0] === 0x52 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x46 &&
    buf[8] === 0x57 && buf[9] === 0x45 && buf[10] === 0x42 && buf[11] === 0x50
  ) {
    return "image/webp";
  }
  return null;
}

export function assertValidObjectKey(key: string): string {
  if (!OBJECT_KEY_PATTERN.test(key)) {
    throw new MediaValidationError("Object key media tidak valid");
  }
  return key;
}

/** Path absolut di disk, dijamin berada di dalam MEDIA_ROOT. */
export function resolveMediaPath(key: string): string {
  const safeKey = assertValidObjectKey(key);
  const root = path.resolve(getMediaRoot());
  const full = path.resolve(root, safeKey);
  if (!full.startsWith(root + path.sep)) {
    throw new MediaValidationError("Path media di luar MEDIA_ROOT");
  }
  return full;
}

export type SavedMedia = { objectKey: string; bytes: number; width: number; height: number };

/**
 * Validasi, resize (sisi terpanjang <= 1600 px), hapus metadata, lalu simpan sebagai WebP.
 * Tulis ke file sementara lalu rename, supaya file setengah jadi tidak pernah terbaca.
 */
export async function saveReceiptImage(
  input: Uint8Array,
  prefix: "receipts" | "campaigns" | "site" | "avatars" = "receipts",
): Promise<SavedMedia> {
  if (input.byteLength === 0) throw new MediaValidationError("File kosong");
  if (input.byteLength > RECEIPT_MAX_BYTES) {
    throw new MediaValidationError("Ukuran file maksimal 2 MB");
  }

  const detected = sniffImageMime(input);
  if (!detected) {
    throw new MediaValidationError("Format harus JPEG, PNG, atau WebP");
  }

  let processed: { data: Buffer; info: sharp.OutputInfo };
  try {
    processed = await sharp(input, { failOn: "error", limitInputPixels: 40_000_000 })
      .rotate() // ikuti orientasi EXIF lalu EXIF dihapus
      .resize({
        width: RECEIPT_MAX_DIMENSION,
        height: RECEIPT_MAX_DIMENSION,
        fit: "inside",
        withoutEnlargement: true,
      })
      .webp({ quality: 82 })
      .toBuffer({ resolveWithObject: true });
  } catch {
    throw new MediaValidationError("Gambar rusak atau tidak bisa dibaca");
  }

  const now = new Date();
  const yyyy = String(now.getUTCFullYear());
  const mm = String(now.getUTCMonth() + 1).padStart(2, "0");
  const name = `${randomBytes(16).toString("hex")}.webp`;
  const objectKey = assertValidObjectKey(`${prefix}/${yyyy}/${mm}/${name}`);

  if (blobEnabled()) {
    await blobPut(objectKey, processed.data, {
      access: "private",
      contentType: "image/webp",
      addRandomSuffix: false,
      allowOverwrite: true,
    });
    return {
      objectKey,
      bytes: processed.data.byteLength,
      width: processed.info.width,
      height: processed.info.height,
    };
  }

  const fullPath = resolveMediaPath(objectKey);
  await mkdir(path.dirname(fullPath), { recursive: true });

  const tmpPath = `${fullPath}.${randomBytes(4).toString("hex")}.tmp`;
  try {
    await writeFile(tmpPath, processed.data, { mode: 0o640 });
    await rename(tmpPath, fullPath);
  } catch (err) {
    await rm(tmpPath, { force: true });
    throw err;
  }

  return {
    objectKey,
    bytes: processed.data.byteLength,
    width: processed.info.width,
    height: processed.info.height,
  };
}

export async function readMedia(objectKey: string): Promise<Buffer> {
  if (blobEnabled()) {
    const result = await blobGet(assertValidObjectKey(objectKey), { access: "private" });
    if (!result || result.statusCode !== 200) {
      throw new MediaValidationError("File media tidak ditemukan");
    }
    return Buffer.from(await new Response(result.stream).arrayBuffer());
  }
  return readFile(resolveMediaPath(objectKey));
}

export async function deleteMedia(objectKey: string): Promise<void> {
  if (blobEnabled()) {
    await blobDel(assertValidObjectKey(objectKey));
    return;
  }
  await rm(resolveMediaPath(objectKey), { force: true });
}
