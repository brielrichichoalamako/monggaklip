"use client";

import { useState } from "react";
import { CalendarClock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Textarea } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { useApiAction } from "@/components/ui/use-api-action";
import { postJson } from "@/lib/client/api";
import { formatDate } from "@/lib/format";
import { nextCalendarYmd, payoutDateAt, ymdOf } from "@/lib/period";

export function PayoutDateButton({
  periodKey,
  label,
  currentAt,
  cutoffAt,
}: {
  periodKey: string;
  label: string;
  currentAt: Date;
  cutoffAt: Date;
}) {
  const { pending, run } = useApiAction();
  const [open, setOpen] = useState(false);
  const [date, setDate] = useState("");
  const [reason, setReason] = useState("");

  // Tanggal paling awal = hari kalender setelah tutup buku.
  const minDate = nextCalendarYmd(new Date(cutoffAt));
  const canSubmit = date !== "" && date >= minDate && reason.trim().length >= 5 && !pending;

  function openDialog() {
    setDate(ymdOf(currentAt));
    setReason("");
    setOpen(true);
  }

  async function apply() {
    const ok = await run(() => postJson(`/api/admin/settlements/${periodKey}/payout-date`, { payoutDate: date, reason }));
    if (ok) setOpen(false);
  }

  return (
    <>
      <Button variant="outline" size="sm" onClick={openDialog}>
        <CalendarClock className="h-4 w-4" aria-hidden /> Ubah tanggal transfer
      </Button>
      <Dialog
        open={open}
        onOpenChange={setOpen}
        title={`Ubah tanggal transfer ${label}`}
        description={`Target saat ini ${formatDate(currentAt)}. Perubahan ini hanya untuk periode ${label}, tidak mengubah aturan global. Antrean pencairan yang sudah dibuat tidak ikut berubah.`}
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Batal
            </Button>
            <Button pending={pending} disabled={!canSubmit} onClick={apply}>
              Simpan tanggal baru
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Field
            label="Tanggal transfer baru"
            htmlFor="payoutDateNew"
            hint={`Paling awal ${formatDate(payoutDateAt(minDate))} (setelah tutup buku).`}
            error={date !== "" && date < minDate ? "Tanggal harus setelah tanggal tutup buku" : undefined}
          >
            <Input id="payoutDateNew" type="date" min={minDate} value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
          <Field label="Alasan perubahan" htmlFor="payoutReason" hint="Wajib diisi. Tercatat di riwayat periode ini.">
            <Textarea id="payoutReason" rows={3} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Misal: transfer ditunda karena hari libur nasional" />
          </Field>
        </div>
      </Dialog>
    </>
  );
}
