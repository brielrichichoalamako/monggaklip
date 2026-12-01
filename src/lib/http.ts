import { NextResponse } from "next/server";
import { ZodError, type ZodType, type ZodTypeDef } from "zod";
import { ServiceError } from "@/lib/errors";

export function jsonOk(data: unknown = { ok: true }, init?: ResponseInit) {
  return NextResponse.json(data, init);
}

export function jsonError(status: number, message: string, extra?: Record<string, unknown>) {
  return NextResponse.json({ ok: false, message, ...extra }, { status });
}

/** ServiceError diteruskan apa adanya; error lain dicatat dan diganti pesan generik. */
export function jsonFromError(err: unknown, tag: string, fallback = "Terjadi kesalahan. Coba lagi.") {
  if (err instanceof ServiceError) return jsonError(err.status, err.message);
  console.error(`[${tag}] gagal`, err);
  return jsonError(500, fallback);
}

/** Parse body JSON dengan schema Zod. Mengembalikan pesan pertama jika gagal. */
export async function parseBody<T>(
  request: Request,
  schema: ZodType<T, ZodTypeDef, unknown>,
): Promise<{ ok: true; data: T } | { ok: false; message: string }> {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return { ok: false, message: "Body harus berupa JSON" };
  }
  try {
    return { ok: true, data: schema.parse(raw) };
  } catch (err) {
    if (err instanceof ZodError) {
      return { ok: false, message: err.issues[0]?.message ?? "Data tidak valid" };
    }
    throw err;
  }
}
