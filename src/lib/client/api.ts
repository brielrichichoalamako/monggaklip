// Helper fetch untuk Client Component. Mengembalikan pesan error dari server.

export type ApiResult<T = unknown> =
  | ({ ok: true; message?: string } & T)
  | { ok: false; message: string; status: number; retryAfter?: number };

async function toResult<T>(res: Response): Promise<ApiResult<T>> {
  const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    return {
      ok: false,
      status: res.status,
      message: typeof data.message === "string" ? data.message : "Terjadi kesalahan. Coba lagi.",
      retryAfter: typeof data.retryAfter === "number" ? data.retryAfter : undefined,
    };
  }
  return { ok: true, ...(data as T) } as ApiResult<T>;
}

const NETWORK_ERROR = { ok: false as const, status: 0, message: "Koneksi bermasalah. Periksa internet Anda." };

export async function sendJson<T = unknown>(
  url: string,
  body: unknown,
  method: "POST" | "PATCH" | "DELETE" = "POST",
): Promise<ApiResult<T>> {
  try {
    const res = await fetch(url, {
      method,
      headers: { "content-type": "application/json", accept: "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    return await toResult<T>(res);
  } catch {
    return NETWORK_ERROR;
  }
}

export function postJson<T = unknown>(url: string, body: unknown): Promise<ApiResult<T>> {
  return sendJson<T>(url, body, "POST");
}

/** Upload satu file sebagai multipart/form-data (field `file`). */
export async function uploadFile<T = unknown>(url: string, file: File): Promise<ApiResult<T>> {
  const form = new FormData();
  form.append("file", file);
  try {
    const res = await fetch(url, { method: "POST", body: form, headers: { accept: "application/json" } });
    return await toResult<T>(res);
  } catch {
    return NETWORK_ERROR;
  }
}
