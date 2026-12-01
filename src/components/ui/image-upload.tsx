"use client";

import { useEffect, useRef, useState } from "react";
import { ImageUp, RefreshCw, X } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { uploadFile } from "@/lib/client/api";
import { RECEIPT_ALLOWED_MIME, RECEIPT_MAX_BYTES } from "@/lib/constants";
import { cn } from "@/lib/utils";

function isEditable(el: EventTarget | null): boolean {
  if (!(el instanceof HTMLElement)) return false;
  return el.isContentEditable || el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement;
}

function imageFromClipboard(data: DataTransfer | null): File | undefined {
  if (!data) return undefined;
  for (const item of Array.from(data.items)) {
    if (item.kind === "file" && item.type.startsWith("image/")) {
      const file = item.getAsFile();
      if (file) return file;
    }
  }
  return undefined;
}

/**
 * Pilih gambar (klik, drag & drop, atau tempel Ctrl+V), unggah ke endpoint,
 * lalu kembalikan object key lewat `onChange`.
 * Pratinjau memakai object URL lokal, bukan URL publik dari server.
 */
export function ImageUpload({
  endpoint,
  onChange,
  initialPreviewUrl,
  label = "Unggah gambar",
  hint = "JPG, PNG, atau WebP. Maksimal 2 MB.",
  pasteAnywhere = true,
}: {
  endpoint: string;
  onChange: (objectKey: string | null) => void;
  initialPreviewUrl?: string | null;
  label?: string;
  hint?: string;
  /** Tangkap Ctrl+V di seluruh halaman. Matikan jika ada beberapa uploader dalam satu halaman. */
  pasteAnywhere?: boolean;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(initialPreviewUrl ?? null);
  const [uploading, setUploading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const handleRef = useRef<(file: File | undefined) => void>();

  async function handle(file: File | undefined) {
    if (!file || uploading) return;
    setError(null);
    if (!(RECEIPT_ALLOWED_MIME as readonly string[]).includes(file.type)) {
      setError("Format harus JPG, PNG, atau WebP");
      return;
    }
    if (file.size > RECEIPT_MAX_BYTES) {
      setError("Ukuran file maksimal 2 MB");
      return;
    }
    setUploading(true);
    const res = await uploadFile<{ objectKey: string }>(endpoint, file);
    setUploading(false);
    if (inputRef.current) inputRef.current.value = "";
    if (!res.ok) {
      setError(res.message);
      return;
    }
    setPreview((old) => {
      if (old?.startsWith("blob:")) URL.revokeObjectURL(old);
      return URL.createObjectURL(file);
    });
    onChange(res.objectKey);
  }
  handleRef.current = handle;

  // Tempel gambar di mana saja pada halaman, kecuali saat fokus di kolom teks.
  useEffect(() => {
    if (!pasteAnywhere) return;
    const onPaste = (e: ClipboardEvent) => {
      if (isEditable(e.target)) return;
      const file = imageFromClipboard(e.clipboardData);
      if (!file) return;
      e.preventDefault();
      handleRef.current?.(file);
    };
    document.addEventListener("paste", onPaste);
    return () => document.removeEventListener("paste", onPaste);
  }, [pasteAnywhere]);

  const openPicker = () => inputRef.current?.click();

  return (
    <div>
      <div
        role="button"
        tabIndex={0}
        aria-label={preview ? "Ganti gambar" : label}
        onClick={() => !preview && openPicker()}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            openPicker();
          }
        }}
        onPaste={(e) => {
          const file = imageFromClipboard(e.clipboardData);
          if (!file) return;
          e.preventDefault();
          e.stopPropagation();
          handle(file);
        }}
        onDragEnter={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragOver={(e) => {
          e.preventDefault();
          e.dataTransfer.dropEffect = "copy";
        }}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragging(false);
        }}
        onDrop={(e) => {
          e.preventDefault();
          setDragging(false);
          handle(e.dataTransfer.files?.[0]);
        }}
        className={cn(
          "group relative flex min-h-[160px] items-center justify-center overflow-hidden rounded-tremor-default border border-dashed border-slate-300 bg-slate-50/60 outline-none transition hover:border-blue-400 focus-visible:ring-2 focus-visible:ring-blue-500",
          !preview && "cursor-pointer hover:bg-blue-50/40",
          dragging && "border-blue-500 bg-blue-50",
          error && "border-red-300",
        )}
      >
        {preview ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={preview} alt="Pratinjau" className="max-h-56 w-full object-contain" />
            <div className="absolute right-2 top-2 flex gap-1.5">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  openPicker();
                }}
                disabled={uploading}
                className="inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-1 text-xs font-medium text-slate-700 shadow hover:text-slate-900"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden /> Ganti
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setPreview(null);
                  onChange(null);
                  if (inputRef.current) inputRef.current.value = "";
                }}
                disabled={uploading}
                className="rounded-full bg-white/95 p-1 text-slate-600 shadow hover:text-slate-900"
                aria-label="Hapus gambar"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </>
        ) : (
          <div className="pointer-events-none flex flex-col items-center gap-2 px-4 py-6 text-center">
            {uploading ? (
              <Skeleton className="h-10 w-16" />
            ) : (
              <ImageUp className={cn("h-6 w-6", dragging ? "text-blue-500" : "text-slate-400")} aria-hidden />
            )}
            <span className="text-sm font-medium text-slate-700">
              {uploading ? "Mengunggah..." : dragging ? "Lepaskan untuk mengunggah" : label}
            </span>
            {!uploading && !dragging ? (
              <span className="text-xs text-slate-500">
                Klik, seret gambar ke sini, atau tempel dengan <kbd className="rounded border border-slate-300 bg-white px-1 font-sans text-[11px]">Ctrl</kbd>+
                <kbd className="rounded border border-slate-300 bg-white px-1 font-sans text-[11px]">V</kbd>
              </span>
            ) : null}
            {!uploading && !dragging ? <span className="text-xs text-slate-400">{hint}</span> : null}
          </div>
        )}

        {preview && (uploading || dragging) ? (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-white/80 text-sm font-medium text-slate-700 backdrop-blur-sm">
            {uploading ? <Skeleton className="h-10 w-16" /> : <ImageUp className="h-6 w-6 text-blue-500" aria-hidden />}
            {uploading ? "Mengunggah..." : "Lepaskan untuk mengganti"}
          </div>
        ) : null}

        <input
          ref={inputRef}
          type="file"
          accept={RECEIPT_ALLOWED_MIME.join(",")}
          className="sr-only"
          tabIndex={-1}
          onClick={(e) => e.stopPropagation()}
          onChange={(e) => handle(e.target.files?.[0])}
        />
      </div>
      {error ? <p className="mt-1 text-xs text-red-600">{error}</p> : null}
    </div>
  );
}
