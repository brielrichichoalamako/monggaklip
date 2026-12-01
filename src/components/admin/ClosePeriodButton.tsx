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
}) {
  const { pending, run } = useApiAction();
  const [open, setOpen] = useState(false);
  const apply = async () => {
    if (await run(() => postJson(`/api/admin/settlements/${periodKey}/close`, {}))) setOpen(false);
  };

  return (
    <>
      <Button onClick={() => setOpen(true)} disabled={disabled}>
        <BookCheck className="h-4 w-4" aria-hidden /> {resume ? "Lanjutkan tutup buku" : `Tutup buku ${label}`}
      </Button>
      <Dialog
        open={open}
        onOpenChange={setOpen}
        title={`Tutup buku ${label}?`}
        description={`${formatIDR(amount)} periode ini akan dikreditkan ke saldo ${clippers} clipper. Sekitar ${autoPayoutCount} clipper (${formatIDR(autoPayoutAmount)}) akan langsung dibuatkan antrean transfer otomatis di menu Pencairan, dan ${rolloverCount} clipper tetap rollover di dompet. Langkah ini tidak bisa dibatalkan.`}
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Batal
            </Button>
            <Button pending={pending} onClick={apply}>
              Ya, tutup buku & buat antrean
            </Button>
          </>
        }
      />
    </>
  );
}
