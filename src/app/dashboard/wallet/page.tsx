import { FileImage, TrendingUp, Wallet, Banknote } from "lucide-react";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { KpiCard } from "@/components/ui/kpi-card";
import { StatusBadge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { FilterTabs, Pagination } from "@/components/ui/query-links";
import { Table, TBody, Td, Th, THead, Tr } from "@/components/ui/table";
import { WithdrawForm } from "@/components/clipper/WithdrawForm";
import { ConfirmActionButton } from "@/components/ui/confirm-action";
import { requireRole } from "@/lib/auth/session";
import { formatIDR } from "@/lib/finance";
import { formatDateTime } from "@/lib/format";
import { parsePage, pickParam, type SearchParams } from "@/lib/pagination";
import { LEDGER_TYPE_LABELS, type LedgerType } from "@/lib/constants";
import { getPlatformConfig } from "@/services/platformConfig";
import { getBankAccount, getWalletSummary, listLedger, listPayoutsClipper, parseBankSnapshot } from "@/services/wallet";
import { cn } from "@/lib/utils";

export const metadata = { title: "Dompet" };

export default async function WalletPage({ searchParams }: { searchParams: SearchParams }) {
  const user = await requireRole("CLIPPER");
  const tab = pickParam(searchParams, "tab", ["payouts"] as const) ?? "ledger";
  const page = parsePage(searchParams);
  const [wallet, cfg, bank, ledger, payouts] = await Promise.all([
    getWalletSummary(user.id),
    getPlatformConfig(),
    getBankAccount(user.id),
    tab === "ledger" ? listLedger(user.id, page) : null,
    tab === "payouts" ? listPayoutsClipper(user.id, page) : null,
  ]);
  const current = ledger ?? payouts;

  return (
    <>
      <PageHeader title="Dompet" description="Saldo bertambah otomatis setiap views baru tercatat. Tarik saldo kapan saja ke rekening Anda." />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
        <KpiCard className="col-span-2 sm:col-span-1" label="Saldo tersedia" value={formatIDR(wallet.balance)} icon={<Wallet className="h-4 w-4" />} tone="emerald" />
        <KpiCard label="Total pendapatan" value={formatIDR(wallet.totalEarned)} icon={<TrendingUp className="h-4 w-4" />} />
        <KpiCard label="Total dicairkan" value={formatIDR(wallet.totalPaidOut)} icon={<Banknote className="h-4 w-4" />} tone="violet" />
      </div>

      <div className="mt-5 grid gap-4 sm:mt-6 sm:gap-6 xl:grid-cols-3">
        <Card className="h-fit">
          <CardHeader title="Tarik saldo" description="Diproses admin dalam 1-2 hari kerja." />
          <CardBody>
            <WithdrawForm
              balance={wallet.balance}
              minWithdraw={Number(cfg.row.minWithdrawAmount)}
              adminFee={Number(cfg.row.adminTransferFee)}
              bank={bank ? { bankName: bank.bankName, accountNumber: bank.accountNumber, accountHolderName: bank.accountHolderName } : null}
              pendingPayout={wallet.pendingPayout ? { id: wallet.pendingPayout.id, amount: wallet.pendingPayout.amountRequested } : null}
            />
          </CardBody>
        </Card>

        <Card className="xl:col-span-2">
          <div className="border-b border-slate-200 px-4 pt-2">
            <FilterTabs
              basePath="/dashboard/wallet"
              params={searchParams}
              param="tab"
              value={tab === "ledger" ? undefined : tab}
              options={[
                { value: undefined, label: "Riwayat saldo" },
                { value: "payouts", label: "Penarikan" },
              ]}
            />
          </div>

          {ledger ? (
            ledger.items.length === 0 ? (
              <EmptyState title="Belum ada transaksi" description="Pendapatan pertama muncul setelah video Anda melewati ambang views." />
            ) : (
              <Table>
                <THead>
                  <tr>
                    <Th>Waktu</Th>
                    <Th>Keterangan</Th>
                    <Th className="text-right">Jumlah</Th>
                  </tr>
                </THead>
                <TBody>
                  {ledger.items.map((l) => {
                    const amount = Number(l.amount);
                    return (
                      <Tr key={l.id}>
                        <Td label="Waktu" className="whitespace-nowrap text-slate-500">{formatDateTime(l.createdAt)}</Td>
                        <Td>
                          <p className="font-medium text-slate-900">{LEDGER_TYPE_LABELS[l.type as LedgerType] ?? l.type}</p>
                          <p className="text-tremor-label text-slate-500">{l.description}</p>
                        </Td>
                        <Td label="Jumlah" className={cn("tabular text-right font-semibold", amount >= 0 ? "text-emerald-700" : "text-slate-900")}>
                          {amount >= 0 ? "+" : "-"}
                          {formatIDR(Math.abs(amount))}
                        </Td>
                      </Tr>
                    );
                  })}
                </TBody>
              </Table>
            )
          ) : payouts && payouts.items.length === 0 ? (
            <EmptyState title="Belum ada penarikan" />
          ) : payouts ? (
            <Table>
              <THead>
                <tr>
                  <Th>Diajukan</Th>
                  <Th>Tujuan</Th>
                  <Th className="text-right">Diterima</Th>
                  <Th>Status</Th>
                  <Th className="text-right">Bukti</Th>
                </tr>
              </THead>
              <TBody>
                {payouts.items.map((p) => {
                  const b = parseBankSnapshot(p.bankSnapshot);
                  return (
                    <Tr key={p.id}>
                      <Td label="Diajukan" className="whitespace-nowrap text-slate-500">{formatDateTime(p.createdAt)}</Td>
                      <Td label="Tujuan">{b ? `${b.bankName} ${b.accountNumber}` : "-"}</Td>
                      <Td label="Diterima" className="tabular text-right font-semibold text-slate-900">
                        {formatIDR(Number(p.netTransferAmount))}
                        <p className="text-tremor-label font-normal text-slate-500">dari {formatIDR(Number(p.amountRequested))}</p>
                      </Td>
                      <Td label="Status">
                        <StatusBadge kind="payout" value={p.status} />
                        {p.adminNotes ? <p className="mt-1 max-w-[220px] text-tremor-label text-slate-500">{p.adminNotes}</p> : null}
                        {p.status === "PENDING" ? (
                          <div className="mt-2">
                            <ConfirmActionButton
                              url={`/api/clipper/payouts/${p.id}`}
                              label="Batalkan"
                              icon="undo"
                              title="Batalkan penarikan?"
                              description={`Permintaan penarikan ${formatIDR(Number(p.amountRequested))} dibatalkan dan seluruh jumlahnya dikembalikan ke saldo Anda.`}
                              confirmLabel="Ya, batalkan"
                            />
                          </div>
                        ) : null}
                      </Td>
                      <Td label="Bukti" className="text-right">
                        {p.receiptObjectKey ? (
                          <a href={`/api/media/receipts/${p.id}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-tremor-label font-medium text-blue-600 hover:underline">
                            <FileImage className="h-3.5 w-3.5" aria-hidden /> Lihat
                          </a>
                        ) : (
                          <span className="text-tremor-label text-slate-400">-</span>
                        )}
                      </Td>
                    </Tr>
                  );
                })}
              </TBody>
            </Table>
          ) : null}
          {current ? <Pagination basePath="/dashboard/wallet" params={searchParams} page={current.page} pageCount={current.pageCount} total={current.total} /> : null}
        </Card>
      </div>
    </>
  );
}
