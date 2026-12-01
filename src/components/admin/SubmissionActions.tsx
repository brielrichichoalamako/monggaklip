"use client";

import { useState } from "react";
import { Ban, Check, PencilLine, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Field, Textarea } from "@/components/ui/form";
import { useApiAction } from "@/components/ui/use-api-action";
import { postJson } from "@/lib/client/api";
import { formatIDR, formatInt } from "@/lib/finance";

const REVOKE_REASONS = [
  "Video dihapus oleh clipper sebelum tutup buku",
  "Indikasi views bot / tidak organik",
  "Melanggar brief atau aturan kampanye",
  "Hashtag atau caption wajib dihapus",
];

const QUICK_REASONS = [
  "Video bukan dari bahan kampanye ini",
  "Akun pengunggah tidak sesuai",
  "Kualitas video tidak memenuhi aturan",
  "Video re-upload / duplikat",
  "Link tidak bisa dibuka",
];

export function SubmissionReviewActions({ submissionId }: { submissionId: string }) {
  const { pending, run } = useApiAction();
  const [rejectOpen, setRejectOpen] = useState(false);
  const [reason, setReason] = useState("");

  return (
    <div className="flex gap-2 max-md:[&>button]:flex-1 md:justify-end md:gap-1.5">
      <Button
        size="sm"
        pending={pending}
        onClick={() => run(() => postJson(`/api/admin/submissions/${submissionId}/review`, { action: "APPROVE" }))}
      >
        <Check className="h-3.5 w-3.5" aria-hidden /> Setujui
      </Button>
      <Button size="sm" variant="outline" pending={pending} onClick={() => setRejectOpen(true)}>
        <X className="h-3.5 w-3.5" aria-hidden /> Tolak
      </Button>

      <Dialog
        open={rejectOpen}
        onOpenChange={setRejectOpen}
        title="Tolak setoran"
        description="Alasan akan dikirim ke clipper lewat email dan tampil di dashboard mereka."
        footer={
          <>
            <Button variant="outline" onClick={() => setRejectOpen(false)}>
              Batal
            </Button>
            <Button
              variant="destructive"
              pending={pending}
              disabled={reason.trim().length < 3}
              onClick={async () => {
                const ok = await run(() =>
                  postJson(`/api/admin/submissions/${submissionId}/review`, { action: "REJECT", rejectionReason: reason.trim() }),
                );
                if (ok) {
                  setRejectOpen(false);
                  setReason("");
                }
              }}
            >
              Tolak setoran
            </Button>
          </>
        }
      >
        <div className="mb-3 flex flex-wrap gap-1.5">
          {QUICK_REASONS.map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setReason(r)}
              className="rounded-full border border-slate-200 px-3 py-2 text-xs sm:px-2.5 sm:py-1 text-slate-600 hover:border-slate-300 hover:bg-slate-50"
            >
              {r}
            </button>
          ))}
        </div>
        <Field label="Alasan penolakan" htmlFor="reason">
          <Textarea id="reason" rows={3} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} />
        </Field>
      </Dialog>
    </div>
  );
}

export function ManualViewsButton({ submissionId, currentViews }: { submissionId: string; currentViews: number }) {
  const { pending, run } = useApiAction();
  const [open, setOpen] = useState(false);
  const [views, setViews] = useState("");
  const parsed = Number(views.replace(/[^\d]/g, ""));
  const invalid = !views || !Number.isFinite(parsed) || parsed < currentViews;

  return (
    <>
      <Button size="sm" variant="outline" className="max-md:w-full" onClick={() => setOpen(true)}>
        <PencilLine className="h-3.5 w-3.5" aria-hidden /> Input views
      </Button>
      <Dialog
        open={open}
        onOpenChange={setOpen}
        title="Input views manual"
        description="Buka video, cek jumlah views saat ini, lalu masukkan angkanya. Pendapatan dihitung otomatis dari selisih views."
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Batal
            </Button>
            <Button
              pending={pending}
              disabled={invalid}
              onClick={async () => {
                const ok = await run(() => postJson(`/api/admin/submissions/${submissionId}/manual-views`, { recordedViews: parsed }), {
                  success: "Views dicatat",
                });
                if (ok) {
                  setOpen(false);
                  setViews("");
                }
              }}
            >
              Simpan views
            </Button>
          </>
        }
      >
        <Field
          label="Views saat ini"
          htmlFor="views"
          hint={`Tercatat sebelumnya: ${formatInt(currentViews)} views. Nilai baru tidak boleh lebih kecil.`}
          error={views && parsed < currentViews ? "Views baru lebih kecil dari yang tercatat" : undefined}
        >
          <Input id="views" inputMode="numeric" className="tabular" value={views} onChange={(e) => setViews(e.target.value.replace(/[^\d]/g, ""))} autoFocus />
        </Field>
      </Dialog>
    </>
  );
}

export function RevokeSubmissionButton({
  submissionId,
  unsettledViews,
  unsettledEarnings,
}: {
  submissionId: string;
  unsettledViews: number;
  unsettledEarnings: number;
}) {
  const { pending, run } = useApiAction();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");

  return (
    <>
      <Button size="sm" variant="outline" className="text-red-600 hover:bg-red-50 hover:text-red-700" onClick={() => setOpen(true)}>
        <Ban className="h-3.5 w-3.5" aria-hidden /> Cabut
      </Button>
      <Dialog
        open={open}
        onOpenChange={setOpen}
        title="Cabut & tolak video ini?"
        description="Status video akan diubah menjadi Ditolak sehingga berhenti dihitung. Pendapatan periode sebelumnya yang sudah masuk saldo tidak dibatalkan."
        footer={
          <>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Batal
            </Button>
            <Button
              variant="destructive"
              pending={pending}
              disabled={reason.trim().length < 3}
              onClick={async () => {
                const ok = await run(() =>
                  postJson(`/api/admin/submissions/${submissionId}/revoke`, { reason: reason.trim() }),
                );
                if (ok) {
                  setOpen(false);
                  setReason("");
                }
              }}
            >
              Ya, cabut video
            </Button>
          </>
        }
      >
        <div className="mb-3 rounded-xl bg-amber-50 px-3.5 py-2.5 text-tremor-label text-amber-900 ring-1 ring-inset ring-amber-200">
          {unsettledEarnings > 0 ? (
            <>
              <strong>{formatInt(unsettledViews)} views</strong> (<strong>{formatIDR(unsettledEarnings)}</strong>) yang masih menunggu tutup buku akan{" "}
              <strong>dihanguskan</strong> dan dikembalikan ke budget kampanye.
            </>
          ) : (
            "Tidak ada views periode berjalan (UNSETTLED) yang perlu dihanguskan. Video akan ditandai Ditolak dan berhenti dipantau."
          )}
        </div>
        <div className="mb-3 flex flex-wrap gap-1.5">
          {REVOKE_REASONS.map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setReason(r)}
              className="rounded-full border border-slate-200 px-3 py-2 text-xs text-slate-600 hover:border-slate-300 hover:bg-slate-50 sm:px-2.5 sm:py-1"
            >
              {r}
            </button>
          ))}
        </div>
        <Field label="Alasan pencabutan" htmlFor="revoke-reason">
          <Textarea id="revoke-reason" rows={3} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} />
        </Field>
      </Dialog>
    </>
  );
}
