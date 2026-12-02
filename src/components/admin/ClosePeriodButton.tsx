"use client";

import { useState } from "react";
import { BookCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { useApiAction } from "@/components/ui/use-api-action";
import { postJson } from "@/lib/client/api";
import { formatIDR } from "@/lib/finance";

export function ClosePeriodButton({
  periodKey,
  label,
  amount,
  clippers,
  autoPayoutCount,
  autoPayoutAmount,
  rolloverCount,
  resume = false,
  disabled = false,
  early = false,
  scheduleLabel,
}: {
  periodKey: string;
  label: string;
  amount: number;
  clippers: number;
  autoPayoutCount: number;
  autoPayoutAmount: number;
  rolloverCount: number;
  resume?: boolean;
  disabled?: boolean;
  /** Menutup periode yang masih berjalan, sebelum tanggal cutoff. */
  early?: boolean;
  /** Waktu cutoff terjadwal, untuk peringatan tutup lebih awal. */
  scheduleLabel?: string;
}) {
  const { pending, run } = useApiAction();
  const [open, setOpen] = useState(false);
  const apply = async () => {
    if (await run(() => postJson(`/api/admin/settlements/${periodKey}/close`, early ? { early: true } : {}))) setOpen(false);
  };

  const actionLabel = resume ? "Lanjutkan tutup buku" : early ? "Tutup buku sekarang" : `Tutup buku ${label}`;
  const description = early
    ? `Jadwal periode ini masih ${scheduleLabel ?? "belum lewat"}. ${formatIDR(amount)} yang sudah tercatat masuk saldo ${clippers} clipper. Views yang disetujui setelah ini masuk periode berikutnya. Sekitar ${autoPayoutCount} clipper (${formatIDR(autoPayoutAmount)}) langsung dibuatkan antrean transfer, dan ${rolloverCount} clipper tetap rollover. Langkah ini tidak bisa dibatalkan.`
    : `${formatIDR(amount)} periode ini akan dikreditkan ke saldo ${clippers} clipper. Sekitar ${autoPayoutCount} clipper (${formatIDR(autoPayoutAmount)}) akan langsung dibuatkan antrean transfer otomatis di menu Pencairan, dan ${rolloverCount} clipper tetap rollover di dompet. Langkah ini tidak bisa dibatalkan.`;

  return (
    <>
      <Button type="button" onClick={() => setOpen(true)} disabled={disabled}>
        <BookCheck className="h-4 w-4" aria-hidden /> {actionLabel}
      </Button>
      <Dialog
        open={open}
        onOpenChange={setOpen}
        title={early ? `Tutup buku ${label} sekarang?` : `Tutup buku ${label}?`}
        description={description}
        size="sm"
        footer={
          <>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Batal
            </Button>
            <Button type="button" pending={pending} onClick={apply}>
              {early ? "Ya, tutup sekarang" : "Ya, tutup buku & buat antrean"}
            </Button>
          </>
        }
      />
    </>
  );
}
