"use client";

import { useState } from "react";
import { signOut } from "next-auth/react";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { sendJson } from "@/lib/client/api";

export function DeleteAccountSection() {
  const [open, setOpen] = useState(false);
  const [confirmText, setConfirmText] = useState("");
  const [pending, setPending] = useState(false);

  const canDelete = confirmText.trim().toUpperCase() === "HAPUS";

  async function handleDelete() {
    if (!canDelete || pending) return;
    setPending(true);
    const res = await sendJson("/api/clipper/account", {}, "DELETE");
    if (!res.ok) {
      setPending(false);
      toast.error(res.message);
      return;
    }
    toast.success(res.message ?? "Akun berhasil dihapus");
    await signOut({ callbackUrl: "/login?deleted=1" });
  }

  return (
    <>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <p className="text-tremor-default font-medium text-slate-900">Hapus akun secara permanen</p>
          <p className="mt-0.5 text-tremor-label text-slate-500">
            Setelah dihapus, Anda tidak lagi dapat masuk ke akun ini. Pastikan tidak ada pencairan yang masih diproses.
          </p>
        </div>
        <Button
          type="button"
          variant="destructive"
          size="sm"
          className="shrink-0 self-start sm:self-center"
          onClick={() => {
            setConfirmText("");
            setOpen(true);
          }}
        >
          <Trash2 className="h-3.5 w-3.5" aria-hidden /> Hapus akun saya
        </Button>
      </div>

      <Dialog
        open={open}
        onOpenChange={(next) => {
          if (!pending) setOpen(next);
        }}
        title="Hapus akun Anda?"
        description="Tindakan ini tidak dapat dibatalkan. Akses ke akun, profil, dan rekening pembayaran Anda akan dihapus permanen."
        size="sm"
        footer={
          <>
            <Button type="button" variant="outline" disabled={pending} onClick={() => setOpen(false)}>
              Batal
            </Button>
            <Button type="button" variant="destructive" pending={pending} disabled={!canDelete} onClick={() => void handleDelete()}>
              {pending ? "Menghapus..." : "Ya, hapus akun"}
            </Button>
          </>
        }
      >
        <Field label='Ketik "HAPUS" untuk konfirmasi' htmlFor="delete-account-confirm">
          <Input
            id="delete-account-confirm"
            value={confirmText}
            onChange={(e) => setConfirmText(e.target.value)}
            placeholder="HAPUS"
            autoComplete="off"
          />
        </Field>
      </Dialog>
    </>
  );
}
