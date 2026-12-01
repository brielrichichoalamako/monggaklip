"use client";

import { createContext, useContext, type ReactNode } from "react";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Textarea } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { ImageUpload } from "@/components/ui/image-upload";
import { siteImageUrl } from "@/lib/siteContent/resolve";
import { IMAGE_FORMAT_NOTE, type ImageSpec } from "@/lib/siteContent/imageSpecs";
import type { LandingContent } from "@/lib/siteContent/schema";

/**
 * Pondasi form konten landing: draft di context + field generik yang dialamatkan lewat path.
 * Setiap section memakai field yang sama, jadi perilaku dan tampilan seragam.
 */

export type Path = (string | number)[];

type DraftCtx = { draft: LandingContent; set: (path: Path, value: unknown) => void };
const Ctx = createContext<DraftCtx | null>(null);

export function DraftProvider({ value, children }: { value: DraftCtx; children: ReactNode }) {
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

function useDraft(): DraftCtx {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("DraftProvider tidak ditemukan");
  return ctx;
}

export function getIn(obj: unknown, path: Path): unknown {
  return path.reduce<unknown>((acc, key) => (acc == null ? undefined : (acc as Record<string | number, unknown>)[key]), obj);
}

/** Salin-saat-tulis: hanya cabang yang berubah yang diganti objek baru. */
export function setIn<T>(obj: T, path: Path, value: unknown): T {
  if (path.length === 0) return value as T;
  const [head, ...rest] = path as [string | number, ...Path];
  const clone = (Array.isArray(obj) ? [...obj] : { ...(obj as object) }) as Record<string | number, unknown>;
  clone[head] = setIn(clone[head], rest, value);
  return clone as T;
}

export function TextField({
  path,
  label,
  hint,
  multiline,
  rows = 3,
  className,
}: {
  path: Path;
  label: string;
  hint?: ReactNode;
  multiline?: boolean;
  rows?: number;
  className?: string;
}) {
  const { draft, set } = useDraft();
  const value = String(getIn(draft, path) ?? "");
  const id = path.join("-");
  return (
    <Field label={label} htmlFor={id} hint={hint} className={className}>
      {multiline ? (
        <Textarea id={id} rows={rows} value={value} onChange={(e) => set(path, e.target.value)} />
      ) : (
        <Input id={id} value={value} onChange={(e) => set(path, e.target.value)} />
      )}
    </Field>
  );
}

export function ToggleField({ path, label, hint }: { path: Path; label: string; hint?: string }) {
  const { draft, set } = useDraft();
  const checked = Boolean(getIn(draft, path));
  const id = path.join("-");
  return (
    <div>
      <label htmlFor={id} className="flex cursor-pointer items-center gap-2.5 text-sm font-medium text-slate-700">
        <input id={id} type="checkbox" checked={checked} onChange={(e) => set(path, e.target.checked)} className="h-5 w-5 rounded border-slate-300 accent-blue-600 sm:h-4 sm:w-4" />
        {label}
      </label>
      {hint ? <p className="mt-1 pl-6 text-xs text-slate-500">{hint}</p> : null}
    </div>
  );
}

/** Panduan ukuran gambar. Semua angka berasal dari IMAGE_SPECS (SSOT). */
export function ImageSpecNote({ spec }: { spec: ImageSpec }) {
  return (
    <dl className="mt-2 grid gap-x-4 gap-y-1 rounded-tremor-default bg-blue-50/60 p-3 text-xs text-slate-600 sm:grid-cols-[auto_1fr]">
      <dt className="font-medium text-slate-700">Ukuran ideal</dt>
      <dd>{spec.size}</dd>
      <dt className="font-medium text-slate-700">Rasio</dt>
      <dd>{spec.ratio}</dd>
      <dt className="font-medium text-slate-700">Format</dt>
      <dd>{IMAGE_FORMAT_NOTE} Otomatis dikonversi ke WebP.</dd>
      <dt className="font-medium text-slate-700">Catatan</dt>
      <dd>{spec.note}</dd>
    </dl>
  );
}

export function ImageField({ path, label, spec, className }: { path: Path; label: string; spec: ImageSpec; className?: string }) {
  const { draft, set } = useDraft();
  const value = (getIn(draft, path) as string | null) ?? null;
  return (
    <Field label={label} optional className={className}>
      {/* key: pratinjau ikut berganti saat gambar diganti atau di-reset. */}
      <ImageUpload
        key={value ?? "kosong"}
        endpoint="/api/upload/site-image"
        initialPreviewUrl={siteImageUrl(value)}
        onChange={(key) => set(path, key)}
        label={`Unggah ${label.toLowerCase()}`}
        hint={`Ideal ${spec.size}`}
        pasteAnywhere={false}
      />
      <ImageSpecNote spec={spec} />
    </Field>
  );
}

/** Daftar yang bisa ditambah, dihapus, dan diurutkan. `render` menggambar field satu item. */
export function ListEditor({
  path,
  max,
  min = 0,
  addLabel,
  empty,
  itemLabel,
  render,
}: {
  path: Path;
  max: number;
  min?: number;
  addLabel: string;
  empty: unknown;
  itemLabel: (index: number) => string;
  render: (itemPath: Path) => ReactNode;
}) {
  const { draft, set } = useDraft();
  const items = (getIn(draft, path) as unknown[]) ?? [];

  const move = (from: number, to: number) => {
    if (to < 0 || to >= items.length) return;
    const next = [...items];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item);
    set(path, next);
  };

  return (
    <div className="space-y-3">
      {items.map((_, i) => (
        <div key={i} className="rounded-tremor-default border border-slate-200 bg-slate-50/50 p-3 sm:p-4">
          <div className="mb-3 flex items-center justify-between gap-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{itemLabel(i)}</p>
            <div className="flex items-center gap-1">
              <Button type="button" variant="ghost" size="icon" className="h-10 w-10 sm:h-8 sm:w-8" onClick={() => move(i, i - 1)} disabled={i === 0} aria-label="Naikkan">
                <ArrowUp className="h-4 w-4" />
              </Button>
              <Button type="button" variant="ghost" size="icon" className="h-10 w-10 sm:h-8 sm:w-8" onClick={() => move(i, i + 1)} disabled={i === items.length - 1} aria-label="Turunkan">
                <ArrowDown className="h-4 w-4" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-10 w-10 text-red-600 hover:bg-red-50 sm:h-8 sm:w-8"
                onClick={() => set(path, items.filter((__, idx) => idx !== i))}
                disabled={items.length <= min}
                aria-label="Hapus"
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">{render([...path, i])}</div>
        </div>
      ))}
      <Button type="button" variant="outline" size="sm" onClick={() => set(path, [...items, empty])} disabled={items.length >= max}>
        <Plus className="h-4 w-4" aria-hidden /> {addLabel}
      </Button>
    </div>
  );
}

export function Section({ title, description, children }: { title: string; description?: ReactNode; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-slate-200/80 bg-white shadow-tremor-card">
      <div className="border-b border-slate-100 px-4 py-3.5 sm:px-5 sm:py-4">
        <h2 className="text-sm font-semibold text-slate-900">{title}</h2>
        {description ? <p className="mt-0.5 text-tremor-label leading-relaxed text-slate-500">{description}</p> : null}
      </div>
      <div className="grid gap-4 p-4 sm:grid-cols-2 sm:p-5">{children}</div>
    </section>
  );
}

/** Judul bisa menyorot kata dengan tanda *bintang*. */
export const TITLE_HINT = "Bungkus kata dengan *bintang* untuk diberi warna, contoh: Ubah klip jadi *cuan*.";
