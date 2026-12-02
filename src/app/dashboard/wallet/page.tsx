import Link from "next/link";
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  Banknote,
  CalendarClock,
  CheckCircle2,
  ChevronRight,
  FileImage,
  Landmark,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { KpiCard } from "@/components/ui/kpi-card";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { PendingLink } from "@/components/ui/pending-link";
import { Pagination, buildHref } from "@/components/ui/query-links";
import { Table, TBody, Td, Th, THead, Tr } from "@/components/ui/table";
import { requireRole } from "@/lib/auth/session";
import { formatIDR, formatInt } from "@/lib/finance";
import { formatDate, formatDateTime } from "@/lib/format";
import { parsePage, pickParam, type SearchParams } from "@/lib/pagination";
import { periodLabel } from "@/lib/period";
import { LEDGER_TYPE_LABELS, TERMS, type LedgerType } from "@/lib/constants";
import { getPlatformConfig } from "@/services/platformConfig";
import { getAccrued, listClipperSettlements, nextOpenSchedule } from "@/services/settlements";
import { getBankAccount, getWalletSummary, listLedger, listPayoutsClipper, parseBankSnapshot } from "@/services/wallet";
import { cn } from "@/lib/utils";

export const metadata = { title: "Dompet" };

const BASE = "/dashboard/wallet";

const WALLET_TABS: { value: "payouts" | "monthly" | undefined; label: string; shortLabel: string }[] = [
  { value: undefined, label: "Riwayat saldo", shortLabel: "Riwayat" },
  { value: "monthly", label: "Rekap bulanan", shortLabel: "Bulanan" },
  { value: "payouts", label: "Pencairan", shortLabel: "Pencairan" },
];

export default async function WalletPage({ searchParams }: { searchParams: SearchParams }) {
  const user = await requireRole("CLIPPER");
  const tab = pickParam(searchParams, "tab", ["payouts", "monthly"] as const) ?? "ledger";
  const page = parsePage(searchParams);
  const [wallet, cfg, bank, accrued, ledger, payouts, settlements, schedule] = await Promise.all([
    getWalletSummary(user.id),
    getPlatformConfig(),
    getBankAccount(user.id),
    getAccrued(user.id),
    tab === "ledger" ? listLedger(user.id, page) : null,
    tab === "payouts" ? listPayoutsClipper(user.id, page) : null,
    tab === "monthly" ? listClipperSettlements(user.id) : null,
    nextOpenSchedule(),
  ]);
  const current = ledger ?? payouts;
  const minWithdraw = Number(cfg.row.minWithdrawAmount);
  const adminFee = Number(cfg.row.adminTransferFee);
  const projectedTotal = wallet.balance + accrued.total;
  const eligibleForNext = projectedTotal >= minWithdraw && Boolean(bank);
  const minProgressPct = minWithdraw > 0 ? Math.min(100, Math.round((projectedTotal / minWithdraw) * 100)) : 100;

  return (
    <>
      <PageHeader
        title="Dompet"
        description={`Pendapatan dari semua kampanye terkumpul di satu dompet. Setiap tutup buku (${formatDate(schedule.cutoffAt)}), saldo minimal ${formatIDR(minWithdraw)} otomatis ditransfer ke rekening Anda.`}
      />

      {/* Hero Saldo Dompet (mobile-first) + 3 metrik ringkas seimbang */}
      <div className="space-y-2.5 sm:space-y-4">
        <Card className="overflow-hidden">
          <div className="p-4 sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                  <Wallet className="h-4 w-4" aria-hidden />
                </span>
                <div>
                  <p className="text-xs font-medium text-slate-500 sm:text-sm">Saldo dompet</p>
                  <p className="tabular text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                    {formatIDR(wallet.balance)}
                  </p>
                </div>
              </div>

              {!bank ? (
                <Badge color="amber" dot>
                  Rekening belum diisi
                </Badge>
              ) : wallet.pendingPayout ? (
                <Badge color="blue" dot>
                  Menunggu transfer
                </Badge>
              ) : eligibleForNext ? (
                <Badge color="emerald" dot>
                  Siap cair
                </Badge>
              ) : (
                <Badge color="slate" dot>
                  Rollover otomatis
                </Badge>
              )}
            </div>

            <p className="mt-2 text-xs leading-relaxed text-slate-500">
              {wallet.pendingPayout
                ? `${formatIDR(wallet.pendingPayout.amountRequested)} sedang menunggu transfer admin ke rekening Anda.`
                : `Akumulasi siap dicairkan otomatis saat tutup buku ${formatDate(schedule.cutoffAt)}.`}
            </p>

            {!wallet.pendingPayout && bank && !eligibleForNext && minWithdraw > 0 ? (
              <div className="mt-3 rounded-xl bg-slate-50/90 p-3">
                <div className="flex items-baseline justify-between gap-2 text-tremor-label">
                  <span className="text-slate-600">Progres minimal cair ({minProgressPct}%)</span>
                  <span className="tabular font-medium text-slate-900">
                    {formatIDR(projectedTotal)} <span className="font-normal text-slate-400">/ {formatIDR(minWithdraw)}</span>
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-200/80">
                  <div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${minProgressPct}%` }} />
                </div>
              </div>
            ) : null}
          </div>
        </Card>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-4">
          <KpiCard
            className="col-span-2 sm:col-span-1"
            label={TERMS.accrued}
            value={formatIDR(accrued.total)}
            hint={accrued.total > 0 ? `Dari ${accrued.byCampaign.length} kampanye bulanan` : "Tidak ada"}
            icon={<CalendarClock className="h-4 w-4" />}
            tone="violet"
          />
          <KpiCard
            label="Total pendapatan"
            value={formatIDR(wallet.totalEarned)}
            hint="Yang sudah masuk saldo"
            icon={<TrendingUp className="h-4 w-4" />}
          />
          <KpiCard
            label="Total dicairkan"
            value={formatIDR(wallet.totalPaidOut)}
            hint="Sudah ditransfer"
            icon={<Banknote className="h-4 w-4" />}
            tone="slate"
          />
        </div>
      </div>

      <div className="mt-4 grid gap-4 sm:mt-6 sm:gap-6 xl:grid-cols-3">
        <div className="h-fit space-y-4 sm:space-y-6">
          <Card>
            <CardHeader
              title="Jadwal pencairan otomatis"
              description="Pencairan dilakukan kolektif setiap bulan tanpa pengajuan manual."
            />
            <CardBody className="space-y-3.5 p-3.5 sm:p-5">
              <dl className="grid grid-cols-2 gap-2.5 rounded-xl bg-slate-50/90 p-3">
                <div className="min-w-0">
                  <dt className="text-[11px] text-slate-500">Tutup buku</dt>
                  <dd className="tabular mt-0.5 text-xs font-semibold text-slate-900 sm:text-sm">{formatDate(schedule.cutoffAt)}</dd>
                </div>
                <div className="min-w-0">
                  <dt className="text-[11px] text-slate-500">Estimasi transfer</dt>
                  <dd className="tabular mt-0.5 text-xs font-semibold text-slate-900 sm:text-sm">{formatDate(schedule.payoutAt)}</dd>
                </div>
                <div className="min-w-0">
                  <dt className="text-[11px] text-slate-500">Minimal cair</dt>
                  <dd className="tabular mt-0.5 text-xs font-semibold text-slate-900 sm:text-sm">{formatIDR(minWithdraw)}</dd>
                </div>
                <div className="min-w-0">
                  <dt className="text-[11px] text-slate-500">Biaya admin</dt>
                  <dd className="tabular mt-0.5 text-xs font-semibold text-slate-900 sm:text-sm">
                    {adminFee > 0 ? formatIDR(adminFee) : "Gratis"}
                  </dd>
                </div>
              </dl>

              {!bank ? (
                <div className="rounded-xl bg-amber-50 p-3.5 text-tremor-label text-amber-900 ring-1 ring-inset ring-amber-200">
                  <p className="flex items-center gap-1.5 font-semibold">
                    <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden /> Rekening belum diisi
                  </p>
                  <p className="mt-1 leading-relaxed">
                    Lengkapi data bank/e-wallet agar saldo otomatis ditransfer saat tutup buku. Selama rekening kosong, saldo tetap aman (rollover) di dompet Anda.
                  </p>
                  <Button asChild size="sm" variant="outline" className="mt-3 w-full bg-white">
                    <Link href="/dashboard/settings">Isi rekening sekarang</Link>
                  </Button>
                </div>
              ) : wallet.pendingPayout ? (
                <div className="rounded-xl bg-blue-50 p-3.5 text-tremor-label text-blue-900 ring-1 ring-inset ring-blue-200">
                  <p className="font-semibold">Transfer sedang diproses admin</p>
                  <p className="mt-1 leading-relaxed">
                    Sebesar <strong className="tabular">{formatIDR(wallet.pendingPayout.amountRequested)}</strong> ke {bank.bankName} {bank.accountNumber}.
                  </p>
                  <p className="mt-1 leading-relaxed text-blue-800">
                    Dana ditahan dan belum masuk ke rekening Anda. Status berubah menjadi &quot;Sudah dicairkan&quot; setelah admin mengirim transfer dan mengunggah bukti.
                  </p>
                </div>
              ) : eligibleForNext ? (
                <div className="rounded-xl bg-emerald-50 p-3.5 text-tremor-label text-emerald-900 ring-1 ring-inset ring-emerald-200">
                  <p className="flex items-center gap-1.5 font-semibold">
                    <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden /> Siap cair di periode {periodLabel(schedule.periodKey)}
                  </p>
                  <p className="mt-1 leading-relaxed">
                    Estimasi cair <strong className="tabular">{formatIDR(projectedTotal)}</strong> ke {bank.bankName} {bank.accountNumber} a.n. {bank.accountHolderName}.
                  </p>
                </div>
              ) : (
                <div className="rounded-xl bg-slate-50 p-3.5 text-tremor-label text-slate-700 ring-1 ring-inset ring-slate-200">
                  <p className="font-semibold text-slate-900">Rollover otomatis</p>
                  <p className="mt-1 leading-relaxed">
                    Butuh <strong className="tabular">{formatIDR(Math.max(0, minWithdraw - projectedTotal))}</strong> lagi untuk mencapai minimal {formatIDR(minWithdraw)}. Saldo tidak hangus dan otomatis terbawa ke periode berikutnya.
                  </p>
                </div>
              )}

              {bank ? (
                <Link
                  href="/dashboard/settings"
                  className="flex items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-white px-3 py-2.5 transition-colors hover:border-slate-300 hover:bg-slate-50"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
                      <Landmark className="h-4 w-4" aria-hidden />
                    </span>
                    <div className="min-w-0">
                      <p className="text-[11px] text-slate-500">Rekening tujuan</p>
                      <p className="truncate text-xs font-medium text-slate-900">
                        {bank.bankName} · {bank.accountNumber}
                      </p>
                    </div>
                  </div>
                  <span className="inline-flex shrink-0 items-center gap-0.5 text-tremor-label font-medium text-blue-600">
                    Ubah <ChevronRight className="h-3.5 w-3.5" aria-hidden />
                  </span>
                </Link>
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
          <div className="border-b border-slate-100 p-3.5 sm:px-5 sm:py-4">
            <nav
              className="grid grid-cols-3 items-center gap-1 rounded-xl bg-slate-100/90 p-1 sm:inline-flex"
              aria-label="Riwayat dompet"
            >
              {WALLET_TABS.map((item) => {
                const active = (item.value ?? "ledger") === tab;
                return (
                  <PendingLink
                    key={item.value ?? "ledger"}
                    href={buildHref(BASE, searchParams, { tab: item.value, page: undefined })}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "inline-flex min-h-[36px] items-center justify-center whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-medium transition-all sm:min-h-[32px] sm:px-4 sm:text-sm",
                      active ? "bg-white text-slate-900 shadow-sm ring-1 ring-slate-200/80" : "text-slate-600 hover:text-slate-900",
                    )}
                  >
                    <span className="sm:hidden">{item.shortLabel}</span>
                    <span className="hidden sm:inline">{item.label}</span>
                  </PendingLink>
                );
              })}
            </nav>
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
                  <li key={s.id} className="px-4 py-3.5 sm:px-5 sm:py-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="font-medium text-slate-900">{s.label}</p>
                        <p className="mt-0.5 text-tremor-label text-slate-500">
                          {s.campaignCount} kampanye · {s.submissionCount} video · {formatInt(s.totalViews)} views
                        </p>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="tabular font-semibold text-emerald-700">+{formatIDR(s.totalAmount)}</p>
                        <p className="text-[11px] text-slate-400">Masuk {formatDate(s.createdAt)}</p>
                      </div>
                    </div>
                    <ul className="mt-3 space-y-2 rounded-xl bg-slate-50/90 p-3">
                      {s.items.map((i) => (
                        <li
                          key={i.campaignId}
                          className="flex flex-col gap-0.5 text-tremor-label xs:flex-row xs:items-center xs:justify-between xs:gap-3"
                        >
                          <span className="min-w-0 truncate text-slate-700">{i.title}</span>
                          <span className="tabular shrink-0 text-slate-500">
                            {formatInt(i.views)} views · <span className="font-medium text-slate-900">{formatIDR(i.amount)}</span>
                          </span>
                        </li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ul>
            )
          ) : ledger ? (
            ledger.items.length === 0 && ledger.held.length === 0 ? (
              <EmptyState title="Belum ada transaksi" description="Pendapatan pertama muncul setelah video Anda melewati ambang views." />
            ) : (
              <>
                {/* Mobile-first transaction list */}
                <ul className="divide-y divide-slate-100 md:hidden">
                  {ledger.held.map((h) => (
                    <li key={`held-${h.id}`} className="bg-amber-50/50 px-4 py-3.5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex min-w-0 items-start gap-2.5">
                          <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
                            <ArrowUpRight className="h-4 w-4" aria-hidden />
                          </span>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <p className="text-sm font-medium text-slate-900">Penarikan dana</p>
                              <StatusBadge kind="payout" value="PENDING" />
                            </div>
                            <p className="mt-0.5 text-tremor-label text-slate-600">{h.description}</p>
                            <p className="mt-0.5 text-[11px] text-amber-700">Dana ditahan, menunggu transfer admin.</p>
                            <p className="mt-1 text-[11px] text-slate-400">{formatDateTime(h.createdAt)}</p>
                          </div>
                        </div>
                        <span className="tabular shrink-0 text-sm font-semibold text-amber-700">
                          -{formatIDR(h.amountRequested)}
                        </span>
                      </div>
                    </li>
                  ))}
                  {ledger.items.map((l) => {
                    const amount = Number(l.amount);
                    const isPositive = amount >= 0;
                    const isWithdraw = l.type === "WITHDRAW_DEBIT" || l.type === "WITHDRAW_REFUND";
                    return (
                      <li key={l.id} className="px-4 py-3.5">
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex min-w-0 items-start gap-2.5">
                            <span
                              className={cn(
                                "mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl",
                                isPositive ? "bg-emerald-50 text-emerald-600" : "bg-slate-100 text-slate-600",
                              )}
                            >
                              {isPositive ? (
                                <ArrowDownLeft className="h-4 w-4" aria-hidden />
                              ) : (
                                <ArrowUpRight className="h-4 w-4" aria-hidden />
                              )}
                            </span>
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <p className="text-sm font-medium text-slate-900">
                                  {LEDGER_TYPE_LABELS[l.type as LedgerType] ?? l.type}
                                </p>
                                {isWithdraw && l.payoutStatus ? <StatusBadge kind="payout" value={l.payoutStatus} /> : null}
                              </div>
                              <p className="mt-0.5 text-tremor-label text-slate-500">{l.description}</p>
                              {l.type === "WITHDRAW_DEBIT" && l.payoutStatus === "PENDING" ? (
                                <p className="mt-0.5 text-[11px] text-amber-700">Dana ditahan, belum ditransfer admin.</p>
                              ) : null}
                              {l.type === "WITHDRAW_DEBIT" && l.payoutStatus === "REJECTED" ? (
                                <p className="mt-0.5 text-[11px] text-slate-500">Penarikan dibatalkan, saldo dikembalikan.</p>
                              ) : null}
                              <p className="mt-1 text-[11px] text-slate-400">{formatDateTime(l.createdAt)}</p>
                            </div>
                          </div>
                          <span
                            className={cn(
                              "tabular shrink-0 text-sm font-semibold",
                              isPositive ? "text-emerald-700" : "text-slate-900",
                            )}
                          >
                            {isPositive ? "+" : "-"}
                            {formatIDR(Math.abs(amount))}
                          </span>
                        </div>
                      </li>
                    );
                  })}
                </ul>

                {/* Desktop table */}
                <div className="hidden md:block">
                  <Table>
                    <THead>
                      <tr>
                        <Th>Waktu</Th>
                        <Th>Keterangan</Th>
                        <Th className="text-right">Jumlah</Th>
                      </tr>
                    </THead>
                    <TBody>
                      {ledger.held.map((h) => (
                        <Tr key={`held-${h.id}`} className="bg-amber-50/50">
                          <Td label="Waktu" className="whitespace-nowrap text-slate-500">
                            {formatDateTime(h.createdAt)}
                          </Td>
                          <Td>
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="font-medium text-slate-900">Penarikan dana</p>
                              <StatusBadge kind="payout" value="PENDING" />
                            </div>
                            <p className="text-tremor-label text-slate-500">{h.description}</p>
                            <p className="text-tremor-label text-amber-700">Dana ditahan, belum ditransfer admin ke rekening Anda.</p>
                          </Td>
                          <Td label="Jumlah" className="tabular text-right font-semibold text-amber-700">
                            -{formatIDR(h.amountRequested)}
                          </Td>
                        </Tr>
                      ))}
                      {ledger.items.map((l) => {
                        const amount = Number(l.amount);
                        const isWithdraw = l.type === "WITHDRAW_DEBIT" || l.type === "WITHDRAW_REFUND";
                        return (
                          <Tr key={l.id}>
                            <Td label="Waktu" className="whitespace-nowrap text-slate-500">
                              {formatDateTime(l.createdAt)}
                            </Td>
                            <Td>
                              <div className="flex flex-wrap items-center gap-2">
                                <p className="font-medium text-slate-900">{LEDGER_TYPE_LABELS[l.type as LedgerType] ?? l.type}</p>
                                {isWithdraw && l.payoutStatus ? <StatusBadge kind="payout" value={l.payoutStatus} /> : null}
                              </div>
                              <p className="text-tremor-label text-slate-500">{l.description}</p>
                              {l.type === "WITHDRAW_DEBIT" && l.payoutStatus === "PENDING" ? (
                                <p className="text-tremor-label text-amber-700">Dana ditahan, belum ditransfer admin ke rekening Anda.</p>
                              ) : null}
                              {l.type === "WITHDRAW_DEBIT" && l.payoutStatus === "REJECTED" ? (
                                <p className="text-tremor-label text-slate-500">Penarikan ditolak atau dibatalkan, saldo dikembalikan.</p>
                              ) : null}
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
                </div>
              </>
            )
          ) : payouts && payouts.items.length === 0 ? (
            <EmptyState title="Belum ada pencairan" description="Pencairan otomatis muncul di sini setelah tutup buku bulanan." />
          ) : payouts ? (
            <>
              {/* Mobile-first payout cards */}
              <ul className="divide-y divide-slate-100 md:hidden">
                {payouts.items.map((p) => {
                  const b = parseBankSnapshot(p.bankSnapshot);
                  const items = p.settlement?.items ?? [];
                  return (
                    <li key={p.id} className="px-4 py-3.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {p.periodKey ? <Badge color="blue">{periodLabel(p.periodKey)}</Badge> : null}
                          <span className="text-[11px] text-slate-400">{formatDateTime(p.createdAt)}</span>
                        </div>
                        <StatusBadge kind="payout" value={p.status} />
                      </div>

                      <div className="mt-2.5 grid grid-cols-2 gap-2 rounded-xl bg-slate-50/90 px-3 py-2.5">
                        <div className="min-w-0">
                          <p className="text-[11px] text-slate-500">Diterima</p>
                          <p className="tabular mt-0.5 text-sm font-semibold text-slate-900">
                            {formatIDR(Number(p.netTransferAmount))}
                          </p>
                          {Number(p.netTransferAmount) !== Number(p.amountRequested) ? (
                            <p className="tabular text-[11px] text-slate-400">dari {formatIDR(Number(p.amountRequested))}</p>
                          ) : null}
                        </div>
                        <div className="min-w-0 text-right">
                          <p className="text-[11px] text-slate-500">Tujuan</p>
                          <p className="mt-0.5 truncate text-xs font-medium text-slate-900">
                            {b ? b.bankName : "-"}
                          </p>
                          {b ? <p className="tabular truncate text-[11px] text-slate-500">{b.accountNumber}</p> : null}
                        </div>
                      </div>

                      {p.adminNotes ? (
                        <p className="mt-2 text-tremor-label text-slate-500">Catatan: {p.adminNotes}</p>
                      ) : null}

                      {(items.length > 0 || p.receiptObjectKey) ? (
                        <div className="mt-2.5 flex flex-wrap items-start justify-between gap-2">
                          {items.length > 0 ? (
                            <details className="group min-w-0 flex-1">
                              <summary className="inline-flex cursor-pointer list-none items-center gap-1 text-tremor-label font-medium text-blue-600 hover:underline [&::-webkit-details-marker]:hidden">
                                <ChevronRight className="h-3.5 w-3.5 transition group-open:rotate-90" aria-hidden />
                                Rincian {items.length} kampanye
                              </summary>
                              <ul className="mt-2 space-y-1.5 rounded-xl bg-slate-50 p-2.5 text-tremor-label">
                                {items.map((item) => (
                                  <li key={item.id} className="flex flex-col gap-0.5 xs:flex-row xs:items-center xs:justify-between xs:gap-2">
                                    <span className="truncate text-slate-600">{item.campaign.title}</span>
                                    <span className="tabular shrink-0 text-slate-800">
                                      {formatInt(item.views)} views · {formatIDR(Number(item.amount))}
                                    </span>
                                  </li>
                                ))}
                              </ul>
                            </details>
                          ) : (
                            <span />
                          )}
                          {p.receiptObjectKey ? (
                            <a
                              href={`/api/media/receipts/${p.id}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-tremor-label font-medium text-blue-600 shadow-tremor-input hover:bg-slate-50"
                            >
                              <FileImage className="h-3.5 w-3.5" aria-hidden /> Bukti transfer
                            </a>
                          ) : null}
                        </div>
                      ) : null}
                    </li>
                  );
                })}
              </ul>

              {/* Desktop table */}
              <div className="hidden md:block">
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
                              <a
                                href={`/api/media/receipts/${p.id}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-tremor-label font-medium text-blue-600 hover:underline"
                              >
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
              </div>
            </>
          ) : null}
          {current ? <Pagination basePath={BASE} params={searchParams} page={current.page} pageCount={current.pageCount} total={current.total} /> : null}
        </Card>
      </div>
    </>
  );
}
