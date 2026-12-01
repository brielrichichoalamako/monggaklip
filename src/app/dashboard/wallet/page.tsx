import Link from "next/link";
import { AlertTriangle, Banknote, CalendarClock, CheckCircle2, ChevronRight, FileImage, TrendingUp, Wallet } from "lucide-react";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { KpiCard } from "@/components/ui/kpi-card";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { FilterTabs, Pagination } from "@/components/ui/query-links";
import { Table, TBody, Td, Th, THead, Tr } from "@/components/ui/table";
import { requireRole } from "@/lib/auth/session";
import { formatIDR, formatInt } from "@/lib/finance";
import { formatDate, formatDateTime } from "@/lib/format";
import { parsePage, pickParam, type SearchParams } from "@/lib/pagination";
import { currentCutoffInfo, periodLabel } from "@/lib/period";
import { LEDGER_TYPE_LABELS, TERMS, type LedgerType } from "@/lib/constants";
import { getPlatformConfig } from "@/services/platformConfig";
import { getAccrued, listClipperSettlements } from "@/services/settlements";
import { getBankAccount, getWalletSummary, listLedger, listPayoutsClipper, parseBankSnapshot } from "@/services/wallet";
import { cn } from "@/lib/utils";

export const metadata = { title: "Dompet" };

export default async function WalletPage({ searchParams }: { searchParams: SearchParams }) {
  const user = await requireRole("CLIPPER");
  const tab = pickParam(searchParams, "tab", ["payouts", "monthly"] as const) ?? "ledger";
  const page = parsePage(searchParams);
  const [wallet, cfg, bank, accrued, ledger, payouts, settlements] = await Promise.all([
    getWalletSummary(user.id),
    getPlatformConfig(),
    getBankAccount(user.id),
    getAccrued(user.id),
    tab === "ledger" ? listLedger(user.id, page) : null,
    tab === "payouts" ? listPayoutsClipper(user.id, page) : null,
    tab === "monthly" ? listClipperSettlements(user.id) : null,
  ]);
  const current = ledger ?? payouts;
  const minWithdraw = Number(cfg.row.minWithdrawAmount);
  const adminFee = Number(cfg.row.adminTransferFee);
  const schedule = currentCutoffInfo(cfg.row.cutoffDayOfMonth, cfg.row.payoutDayOfMonth);
  const projectedTotal = wallet.balance + accrued.total;
  const eligibleForNext = projectedTotal >= minWithdraw && Boolean(bank);

  return (
    <>
      <PageHeader
        title="Dompet"
        description={`Pendapatan dari semua kampanye terkumpul di satu dompet. Setiap tutup buku (${formatDate(schedule.cutoffAt)}), saldo minimal ${formatIDR(minWithdraw)} otomatis ditransfer ke rekening Anda.`}
      />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <KpiCard className="col-span-2 xl:col-span-1" label="Saldo dompet" value={formatIDR(wallet.balance)} hint="Akumulasi siap dicairkan saat tutup buku" icon={<Wallet className="h-4 w-4" />} tone="emerald" />
        <KpiCard
          label={TERMS.accrued}
          value={formatIDR(accrued.total)}
          hint={accrued.total > 0 ? `Dari ${accrued.byCampaign.length} kampanye bulanan` : "Tidak ada"}
          icon={<CalendarClock className="h-4 w-4" />}
          tone="violet"
        />
        <KpiCard label="Total pendapatan" value={formatIDR(wallet.totalEarned)} hint="Yang sudah masuk saldo" icon={<TrendingUp className="h-4 w-4" />} />
        <KpiCard label="Total dicairkan" value={formatIDR(wallet.totalPaidOut)} icon={<Banknote className="h-4 w-4" />} tone="slate" />
      </div>

      <div className="mt-5 grid gap-4 sm:mt-6 sm:gap-6 xl:grid-cols-3">
        <div className="h-fit space-y-4 sm:space-y-6">
          <Card>
            <CardHeader
              title="Jadwal pencairan otomatis"
              description="Tidak perlu mengajukan penarikan manual. Pencairan dilakukan kolektif setiap bulan."
            />
            <CardBody className="space-y-4">
              <dl className="space-y-2.5 text-tremor-default">
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-slate-500">Tutup buku berikutnya</dt>
                  <dd className="tabular font-medium text-slate-900">{formatDateTime(schedule.cutoffAt)}</dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-slate-500">Estimasi transfer</dt>
                  <dd className="tabular font-medium text-slate-900">{formatDate(schedule.payoutAt)}</dd>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <dt className="text-slate-500">Batas minimal cair</dt>
                  <dd className="tabular font-medium text-slate-900">{formatIDR(minWithdraw)}</dd>
                </div>
                {adminFee > 0 ? (
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-slate-500">Biaya admin transfer</dt>
                    <dd className="tabular font-medium text-slate-900">{formatIDR(adminFee)}</dd>
                  </div>
                ) : null}
              </dl>

              {!bank ? (
                <div className="rounded-xl bg-amber-50 p-3.5 text-tremor-label text-amber-900 ring-1 ring-inset ring-amber-200">
                  <p className="flex items-center gap-1.5 font-semibold">
                    <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden /> Rekening belum diisi
                  </p>
                  <p className="mt-1">
                    Lengkapi data bank/e-wallet agar saldo otomatis ditransfer saat tutup buku. Selama rekening kosong, saldo tetap aman (rollover) di dompet Anda.
                  </p>
                  <Button asChild size="sm" variant="outline" className="mt-2.5 w-full bg-white">
                    <Link href="/dashboard/settings">Isi rekening sekarang</Link>
                  </Button>
                </div>
              ) : wallet.pendingPayout ? (
                <div className="rounded-xl bg-blue-50 p-3.5 text-tremor-label text-blue-900 ring-1 ring-inset ring-blue-200">
                  <p className="font-semibold">Transfer sedang diproses admin</p>
                  <p className="mt-1">
                    Sebesar <strong className="tabular">{formatIDR(wallet.pendingPayout.amountRequested)}</strong> ke {bank.bankName} {bank.accountNumber}.
                  </p>
                </div>
              ) : eligibleForNext ? (
                <div className="rounded-xl bg-emerald-50 p-3.5 text-tremor-label text-emerald-900 ring-1 ring-inset ring-emerald-200">
                  <p className="flex items-center gap-1.5 font-semibold">
                    <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden /> Siap cair di periode {periodLabel(schedule.periodKey)}
                  </p>
                  <p className="mt-1">
                    Estimasi cair <strong className="tabular">{formatIDR(projectedTotal)}</strong> ke {bank.bankName} {bank.accountNumber} a.n. {bank.accountHolderName}.
                  </p>
                </div>
              ) : (
                <div className="rounded-xl bg-slate-50 p-3.5 text-tremor-label text-slate-700 ring-1 ring-inset ring-slate-200">
                  <p className="font-semibold text-slate-900">Rollover otomatis</p>
                  <p className="mt-1">
                    Estimasi saldo saat ini <strong className="tabular">{formatIDR(projectedTotal)}</strong> (butuh{" "}
                    <strong className="tabular">{formatIDR(Math.max(0, minWithdraw - projectedTotal))}</strong> lagi untuk mencapai batas minimal {formatIDR(minWithdraw)}). Saldo tidak hangus dan otomatis terbawa ke periode berikutnya.
                  </p>
                </div>
              )}

              {bank ? (
                <p className="text-tremor-label text-slate-500">
                  Rekening tujuan: <span className="font-medium text-slate-700">{bank.bankName} {bank.accountNumber}</span> ·{" "}
                  <Link href="/dashboard/settings" className="text-blue-600 hover:underline">
                    Ubah
                  </Link>
                </p>
              ) : null}
            </CardBody>
          </Card>

          {accrued.total > 0 ? (
            <Card>
              <CardHeader
                title={TERMS.accrued}
                description={`Pendapatan dari kampanye bulanan. Masuk ke saldo saat tutup buku (${formatDate(schedule.cutoffAt)}).`}
              />
              <ul className="divide-y divide-slate-100">
                {accrued.byCampaign.map((c) => (
                  <li key={c.campaignId} className="flex items-center justify-between gap-3 px-4 py-3 sm:px-5">
                    <div className="min-w-0">
                      <p className="truncate text-tremor-default font-medium text-slate-900">{c.title}</p>
                      <p className="text-tremor-label text-slate-500">
                        {formatInt(c.views)} views · {formatInt(c.submissions)} video
                      </p>
                    </div>
                    <span className="tabular shrink-0 text-tremor-default font-semibold text-violet-700">{formatIDR(c.amount)}</span>
                  </li>
                ))}
              </ul>
              {accrued.byPeriod.length > 1 ? (
                <p className="border-t border-slate-100 px-4 py-3 text-tremor-label text-slate-500 sm:px-5">
                  {accrued.byPeriod.map((p) => `${periodLabel(p.periodKey)}: ${formatIDR(p.amount)}`).join(" · ")}
                </p>
              ) : null}
            </Card>
          ) : null}
        </div>

        <Card className="xl:col-span-2">
          <div className="border-b border-slate-200 px-4 pt-2">
            <FilterTabs
              basePath="/dashboard/wallet"
              params={searchParams}
              param="tab"
              value={tab === "ledger" ? undefined : tab}
              options={[
                { value: undefined, label: "Riwayat saldo" },
                { value: "monthly", label: "Rekap bulanan" },
                { value: "payouts", label: "Pencairan" },
              ]}
            />
          </div>

          {settlements ? (
            settlements.length === 0 ? (
              <EmptyState
                title="Belum ada rekap bulanan"
                description="Rekap muncul setelah tutup buku bulanan untuk kampanye yang dibayar bulanan."
                icon={<CalendarClock className="h-5 w-5" />}
              />
            ) : (
              <ul className="divide-y divide-slate-100">
                {settlements.map((s) => (
                  <li key={s.id} className="px-4 py-4 sm:px-5">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="font-medium text-slate-900">{s.label}</p>
                        <p className="text-tremor-label text-slate-500">
                          {s.campaignCount} kampanye · {s.submissionCount} video · {formatInt(s.totalViews)} views
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="tabular font-semibold text-emerald-700">+{formatIDR(s.totalAmount)}</p>
                        <p className="text-tremor-label text-slate-400">Masuk {formatDateTime(s.createdAt)}</p>
                      </div>
                    </div>
                    <ul className="mt-3 space-y-1.5 rounded-xl bg-slate-50 p-3">
                      {s.items.map((i) => (
                        <li key={i.campaignId} className="flex items-center justify-between gap-3 text-tremor-label">
                          <span className="min-w-0 truncate text-slate-600">{i.title}</span>
                          <span className="tabular shrink-0 text-slate-500">
                            {formatInt(i.views)} views · <span className="font-medium text-slate-800">{formatIDR(i.amount)}</span>
                          </span>
                        </li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ul>
            )
          ) : ledger ? (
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
            <EmptyState title="Belum ada pencairan" description="Pencairan otomatis muncul di sini setelah tutup buku bulanan." />
          ) : payouts ? (
            <Table>
              <THead>
                <tr>
                  <Th>Periode & rincian</Th>
                  <Th>Tujuan</Th>
                  <Th className="text-right">Diterima</Th>
                  <Th>Status</Th>
                  <Th className="text-right">Bukti</Th>
                </tr>
              </THead>
              <TBody>
                {payouts.items.map((p) => {
                  const b = parseBankSnapshot(p.bankSnapshot);
                  const items = p.settlement?.items ?? [];
                  return (
                    <Tr key={p.id}>
                      <Td label="Periode">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {p.periodKey ? <Badge color="blue">{periodLabel(p.periodKey)}</Badge> : null}
                          <span className="whitespace-nowrap text-tremor-label text-slate-500">{formatDateTime(p.createdAt)}</span>
                        </div>
                        {items.length > 0 ? (
                          <details className="group mt-1.5">
                            <summary className="inline-flex cursor-pointer list-none items-center gap-1 text-tremor-label font-medium text-blue-600 hover:underline [&::-webkit-details-marker]:hidden">
                              <ChevronRight className="h-3.5 w-3.5 transition group-open:rotate-90" aria-hidden />
                              Rincian {items.length} kampanye
                            </summary>
                            <ul className="mt-1.5 space-y-1 rounded-lg bg-slate-50 p-2 text-tremor-label">
                              {items.map((item) => (
                                <li key={item.id} className="flex items-center justify-between gap-2">
                                  <span className="truncate text-slate-600">{item.campaign.title}</span>
                                  <span className="tabular shrink-0 text-slate-800">
                                    {formatInt(item.views)} views · {formatIDR(Number(item.amount))}
                                  </span>
                                </li>
                              ))}
                            </ul>
                          </details>
                        ) : null}
                      </Td>
                      <Td label="Tujuan">{b ? `${b.bankName} ${b.accountNumber}` : "-"}</Td>
                      <Td label="Diterima" className="tabular text-right font-semibold text-slate-900">
                        {formatIDR(Number(p.netTransferAmount))}
                        <p className="text-tremor-label font-normal text-slate-500">dari {formatIDR(Number(p.amountRequested))}</p>
                      </Td>
                      <Td label="Status">
                        <StatusBadge kind="payout" value={p.status} />
                        {p.adminNotes ? <p className="mt-1 max-w-[220px] text-tremor-label text-slate-500">{p.adminNotes}</p> : null}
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
