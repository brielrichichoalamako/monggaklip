"use client";

import { useState } from "react";
import { Banknote, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Textarea } from "@/components/ui/form";
import { ImageUpload } from "@/components/ui/image-upload";
import { CopyButton } from "@/components/ui/copy-button";
import { useApiAction } from "@/components/ui/use-api-action";
import { postJson } from "@/lib/client/api";
import { formatIDR } from "@/lib/finance";

type Props = {
  payoutId: string;
  clipperName: string;
  amountRequested: number;
  adminFee: number;
  netTransferAmount: number;
  bank: { bankName: string; accountNumber: string; accountHolderName: string } | null;
};

export function PayoutReviewActions(props: Props) {
  const { pending, run } = useApiAction();
  const [mode, setMode] = useState<"pay" | "reject" | null>(null);
  const [receiptKey, setReceiptKey] = useState<string | null>(null);
  const [notes, setNotes] = useState("");
  const close = () => {
    setMode(null);
    setReceiptKey(null);
    setNotes("");
  };

  return (
    <div className="flex gap-2 max-md:[&>button]:flex-1 md:justify-end md:gap-1.5">
      <Button size="sm" onClick={() => setMode("pay")}>
        <Banknote className="h-3.5 w-3.5" aria-hidden /> Proses
      </Button>
      <Button size="sm" variant="outline" onClick={() => setMode("reject")}>
        <X className="h-3.5 w-3.5" aria-hidden /> Tolak
      </Button>

      <Dialog
        open={mode === "pay"}
        onOpenChange={(o) => (o ? setMode("pay") : close())}
        title="Transfer & upload bukti"
        description={`Transfer ke rekening ${props.clipperName}, lalu unggah bukti transfernya.`}
        footer={
          <>
            <Button variant="outline" onClick={close}>
              Batal
            </Button>
            <Button
              pending={pending}
              disabled={!receiptKey}
              onClick={async () => {
                if (!receiptKey) return;
                const ok = await run(() =>
                  postJson(`/api/admin/payouts/${props.payoutId}/review`, {
                    action: "APPROVE_PAID",
                    receiptObjectKey: receiptKey,
                    adminNotes: notes.trim() || undefined,
                  }),
                );
                if (ok) close();
              }}
            >
              Tandai sudah ditransfer
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="rounded-tremor-default border border-slate-200 bg-slate-50/70 p-4">
            {props.bank ? (
              <dl className="grid grid-cols-[auto,1fr] gap-x-4 gap-y-1.5 text-tremor-default">
                <dt className="text-slate-500">Bank / e-wallet</dt>
                <dd className="font-medium text-slate-900">{props.bank.bankName}</dd>
                <dt className="text-slate-500">Nomor</dt>
                <dd className="flex items-center gap-1 font-mono font-semibold text-slate-900">
                  {props.bank.accountNumber}
                  <CopyButton value={props.bank.accountNumber} />
                </dd>
                <dt className="text-slate-500">Atas nama</dt>
                <dd className="font-medium text-slate-900">{props.bank.accountHolderName}</dd>
              </dl>
            ) : (
              <p className="text-sm text-red-600">Data rekening tidak tersedia.</p>
            )}
            <div className="mt-3 flex items-center justify-between border-t border-slate-200 pt-3">
              <span className="text-tremor-default text-slate-500">
                Jumlah transfer <span className="text-tremor-label">({formatIDR(props.amountRequested)} - biaya {formatIDR(props.adminFee)})</span>
              </span>
              <span className="tabular flex items-center gap-1 text-lg font-semibold text-slate-900">
                {formatIDR(props.netTransferAmount)}
                <CopyButton value={String(Math.round(props.netTransferAmount))} />
              </span>
            </div>
          </div>
          <Field label="Bukti transfer">
            <ImageUpload endpoint="/api/upload/receipt" onChange={setReceiptKey} label="Unggah screenshot bukti transfer" />
          </Field>
          <Field label="Catatan untuk clipper" htmlFor="pay-notes" optional>
            <Textarea id="pay-notes" rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={500} />
          </Field>
        </div>
      </Dialog>

      <Dialog
        open={mode === "reject"}
        onOpenChange={(o) => (o ? setMode("reject") : close())}
        title="Tolak penarikan"
        description={`Saldo ${formatIDR(props.amountRequested)} akan dikembalikan ke dompet ${props.clipperName}.`}
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={close}>
              Batal
            </Button>
            <Button
              variant="destructive"
              pending={pending}
              disabled={notes.trim().length < 3}
              onClick={async () => {
                const ok = await run(() => postJson(`/api/admin/payouts/${props.payoutId}/review`, { action: "REJECT", adminNotes: notes.trim() }));
                if (ok) close();
              }}
            >
              Tolak & kembalikan saldo
            </Button>
          </>
        }
      >
        <Field label="Alasan penolakan" htmlFor="reject-notes" hint="Contoh: nama pemilik rekening tidak sesuai.">
          <Textarea id="reject-notes" rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={500} />
        </Field>
      </Dialog>
    </div>
  );
}
