"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowDownToLine } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmActionButton } from "@/components/ui/confirm-action";
import { Field, PrefixInput } from "@/components/ui/form";
import { useApiAction } from "@/components/ui/use-api-action";
import { postJson } from "@/lib/client/api";
import { computeNetTransfer, formatIDR } from "@/lib/finance";

type Props = {
  balance: number;
  minWithdraw: number;
  adminFee: number;
  bank: { bankName: string; accountNumber: string; accountHolderName: string } | null;
  pendingPayout: { id: string; amount: number } | null;
};

export function WithdrawForm({ balance, minWithdraw, adminFee, bank, pendingPayout }: Props) {
  const { pending, run } = useApiAction();
  const [amount, setAmount] = useState("");
  const value = Number(amount) || 0;
  const net = computeNetTransfer(value, adminFee);

  const error =
    !amount ? null
    : value < minWithdraw ? `Minimal penarikan ${formatIDR(minWithdraw)}`
    : value > balance ? "Melebihi saldo tersedia"
    : net <= 0 ? "Jumlah harus lebih besar dari biaya admin"
    : null;

  if (!bank) {
    return (
      <div className="rounded-tremor-default border border-dashed border-slate-300 bg-slate-50 p-5 text-center">
        <p className="text-tremor-default font-medium text-slate-900">Lengkapi data rekening dulu</p>
        <p className="mt-1 text-tremor-label text-slate-500">Saldo akan ditransfer ke rekening atau e-wallet yang Anda daftarkan.</p>
        <Button asChild size="sm" className="mt-4">
          <Link href="/dashboard/settings#rekening">Isi data rekening</Link>
        </Button>
      </div>
    );
  }

  if (pendingPayout) {
    return (
      <div className="rounded-tremor-default border border-amber-200 bg-amber-50 p-4 text-tremor-default text-amber-900">
        <p>
          Penarikan {formatIDR(pendingPayout.amount)} masih diproses admin. Anda bisa mengajukan lagi setelah selesai, atau
          batalkan dulu jika jumlahnya salah.
        </p>
        <div className="mt-3">
          <ConfirmActionButton
            url={`/api/clipper/payouts/${pendingPayout.id}`}
            label="Batalkan penarikan"
            icon="undo"
            title="Batalkan penarikan?"
            description={`Permintaan penarikan ${formatIDR(pendingPayout.amount)} dibatalkan dan seluruh jumlahnya dikembalikan ke saldo Anda.`}
            confirmLabel="Ya, batalkan"
          />
        </div>
      </div>
    );
  }

  return (
    <form
      className="space-y-4"
      onSubmit={async (e) => {
        e.preventDefault();
        if (error || !value) return;
        if (await run(() => postJson("/api/clipper/payouts", { amount: value }))) setAmount("");
      }}
    >
      <Field label="Jumlah penarikan" htmlFor="amount" error={error ?? undefined} hint={`Minimal ${formatIDR(minWithdraw)}`}>
        <div className="flex gap-2">
          <div className="flex-1">
            <PrefixInput id="amount" prefix="Rp" inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d]/g, ""))} placeholder="0" />
          </div>
          <Button type="button" variant="outline" onClick={() => setAmount(String(Math.floor(balance)))} disabled={balance <= 0}>
            Semua
          </Button>
        </div>
      </Field>

      <dl className="space-y-1.5 rounded-tremor-default bg-slate-50 p-4 text-tremor-default">
        <div className="flex justify-between">
          <dt className="text-slate-500">Jumlah ditarik</dt>
          <dd className="tabular text-slate-900">{formatIDR(value)}</dd>
        </div>
        <div className="flex justify-between">
          <dt className="text-slate-500">Biaya admin</dt>
          <dd className="tabular text-slate-900">-{formatIDR(adminFee)}</dd>
        </div>
        <div className="flex justify-between border-t border-slate-200 pt-1.5 font-semibold">
          <dt className="text-slate-900">Diterima</dt>
          <dd className="tabular text-emerald-700">{formatIDR(net)}</dd>
        </div>
      </dl>

      <p className="text-tremor-label text-slate-500">
        Ditransfer ke <strong className="text-slate-700">{bank.bankName}</strong> {bank.accountNumber} a.n. {bank.accountHolderName}.{" "}
        <Link href="/dashboard/settings#rekening" className="text-blue-600 hover:underline">
          Ubah
        </Link>
      </p>

      <Button type="submit" className="w-full" pending={pending} disabled={!value || Boolean(error)}>
        <ArrowDownToLine className="h-4 w-4" aria-hidden /> {pending ? "Mengajukan..." : "Ajukan penarikan"}
      </Button>
    </form>
  );
}
