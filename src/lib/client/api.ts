// Helper fetch untuk Client Component. Mengembalikan pesan error dari server.

export type ApiResult<T = unknown> =
  | ({ ok: true; message?: string } & T)
  | { ok: false; message: string; status: number; retryAfter?: number };

export async function postJson<T = unknown>(url: string, body: unknown): Promise<ApiResult<T>> {
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify(body),
    });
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
  } catch {
    return { ok: false, status: 0, message: "Koneksi bermasalah. Periksa internet Anda." };
  }
}
