export const PAGE_SIZE = 20;

export type SearchParams = Record<string, string | string[] | undefined>;

export function firstParam(params: SearchParams, key: string): string | undefined {
  const v = params[key];
  return Array.isArray(v) ? v[0] : v;
}

export function parsePage(params: SearchParams, key = "page"): number {
  const n = Number(firstParam(params, key) ?? "1");
  return Number.isInteger(n) && n > 0 ? Math.min(n, 10_000) : 1;
}

/** Nilai query yang hanya boleh salah satu dari daftar; selain itu undefined. */
export function pickParam<T extends string>(params: SearchParams, key: string, allowed: readonly T[]): T | undefined {
  const v = firstParam(params, key);
  return v && (allowed as readonly string[]).includes(v) ? (v as T) : undefined;
}

/** ID record (cuid) dari query. Nilai lain diabaikan. */
export function idParam(params: SearchParams, key: string): string | undefined {
  const v = firstParam(params, key);
  return v && /^[a-z0-9]{8,40}$/i.test(v) ? v : undefined;
}

export function searchQuery(params: SearchParams): string | undefined {
  const q = firstParam(params, "q")?.trim();
  return q ? q.slice(0, 100) : undefined;
}

export type Paginated<T> = { items: T[]; total: number; page: number; pageCount: number };

export function paginate(page: number, total: number) {
  const pageCount = Math.max(1, Math.ceil(total / PAGE_SIZE));
  return { skip: (Math.min(page, pageCount) - 1) * PAGE_SIZE, take: PAGE_SIZE, pageCount, page: Math.min(page, pageCount) };
}
