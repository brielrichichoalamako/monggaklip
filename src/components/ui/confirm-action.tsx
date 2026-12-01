"use client";

import { useState } from "react";
import { Trash2, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { useAppTransition } from "@/components/ui/app-transition";
import { useApiAction } from "@/components/ui/use-api-action";
import { sendJson } from "@/lib/client/api";
import { cn } from "@/lib/utils";

/**
 * Tombol hapus/tarik/batalkan dengan dialog konfirmasi. Satu komponen untuk semua aksi DELETE
 * supaya tampilan dan perilakunya seragam. `disabledReason` menonaktifkan tombol dan menjelaskan alasannya.
 */
export function ConfirmActionButton({
  url,
  label,
  title,
  description,
  confirmLabel,
  icon = "trash",
  compact = false,
  disabledReason,
  redirectTo,
}: {
  url: string;
  label: string;
  title: string;
  description: string;
  confirmLabel: string;
  icon?: "trash" | "undo";
  /** Hanya ikon (untuk baris tabel). */
  compact?: boolean;
  disabledReason?: string;
  /** Pindah ke halaman ini setelah berhasil (untuk halaman detail yang datanya sudah hilang). */
  redirectTo?: string;
}) {
  const [open, setOpen] = useState(false);
  const { pending, run } = useApiAction();
  const nav = useAppTransition();
  const Icon = icon === "undo" ? Undo2 : Trash2;

  const trigger = compact ? (
    <button
      type="button"
      disabled={Boolean(disabledReason)}
      onClick={() => setOpen(true)}
      title={disabledReason ?? label}
      aria-label={label}
      className={cn(
        "rounded-lg p-2.5 text-slate-400 transition-colors sm:p-1.5",
        disabledReason ? "cursor-not-allowed opacity-40" : "hover:bg-red-50 hover:text-red-600",
      )}
    >
      <Icon className="h-4 w-4" aria-hidden />
    </button>
  ) : (
    <Button
      type="button"
      variant="outline"
      size="sm"
      disabled={Boolean(disabledReason)}
      title={disabledReason}
      onClick={() => setOpen(true)}
      className="text-red-600 hover:bg-red-50 hover:text-red-700"
    >
      <Icon className="h-3.5 w-3.5" aria-hidden /> {label}
    </Button>
  );

  return (
    <>
      {trigger}
      <Dialog
        open={open}
        onOpenChange={(next) => (pending ? undefined : setOpen(next))}
        title={title}
        description={description}
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setOpen(false)} disabled={pending}>
              Batal
            </Button>
            <Button
              variant="destructive"
              pending={pending}
              onClick={async () => {
                const ok = await run(() => sendJson(url, undefined, "DELETE"), {
                  refresh: !redirectTo,
                  onSuccess: () => {
                    if (redirectTo) nav.push(redirectTo);
                  },
                });
                if (ok) setOpen(false);
              }}
            >
              {confirmLabel}
            </Button>
          </>
        }
      />
    </>
  );
}
