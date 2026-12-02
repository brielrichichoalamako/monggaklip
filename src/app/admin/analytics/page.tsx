import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, Banknote, CalendarClock, ChevronRight, Wallet } from "lucide-react";
import { ClipperFinanceTable } from "@/components/admin/analytics-tables";
import { AnalyticsWindowControls } from "@/components/analytics/AnalyticsWindowControls";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { KpiCard } from "@/components/ui/kpi-card";
import { SearchBox } from "@/components/ui/search-box";
import { Pagination } from "@/components/ui/query-links";
import { Table, TBody, Td, Th, THead, Tr } from "@/components/ui/table";
import { requireRole } from "@/lib/auth/session";
import { windowFromParams } from "@/lib/analytics-window";
import { TERMS } from "@/lib/constants";
import { formatIDR, formatInt } from "@/lib/finance";
import { idParam, PAGE_SIZE, paginate, parsePage, searchQuery, type SearchParams } from "@/lib/pagination";
import { periodRange } from "@/lib/period";
import { getAdminFinance, listClipperFinance } from "@/services/analytics";
import { getPlatformConfig } from "@/services/platformConfig";
import { listPeriods } from "@/services/settlements";

export const metadata = { title: "Analitik" };

const BASE = "/admin/analytics";

export default async function AdminAnalyticsMoneyPage({ searchParams }: { searchParams: SearchParams }) {
  await requireRole("ADMIN");
  if (idParam(searchParams, "campaign") || idParam(searchParams, "video") || idParam(searchParams, "clipper")) {
    const qs = new URLSearchParams();
    for (const [key, value] of Object.entries(searchParams)) {
      const val = Array.isArray(value) ? value[0] : value;
      if (val) qs.set(key, val);
    }
    redirect(`/admin/analytics/performa?${qs.toString()}`);
  }

  const window = windowFromParams(searchParams);
  const [finance, periods, cfg, clippers] = await Promise.all([
    getAdminFinance(window),
    listPeriods(),
    getPlatformConfig(),
    listClipperFinance({ q: searchQuery(searchParams), sort: "dicairkan", page: parsePage(searchParams), window }),
  ]);
  const cutoffDay = cfg.row.cutoffDayOfMonth;
  const months = periods.filter((period) => {
    const range = periodRange(period.periodKey, cutoffDay);
    return range.end > window.since && range.start < window.until;
  });
  const monthPg = paginate(parsePage(searchParams, "bulan"), months.length);
  const monthRows = months.slice(monthPg.skip, monthPg.skip + PAGE_SIZE);

  return (
    <>
      <Card className="mb-4 sm:mb-6">
        <div className="p-3.5 sm:p-5">
          <AnalyticsWindowControls basePath={BASE} params={searchParams} window={window} />
        </div>
      </Card>

      <div className="grid grid-cols-2 gap-2.5 sm:gap-4 xl:grid-cols-3">
        <KpiCard
          className="col-span-2 sm:col-span-1"
          label={TERMS.paidOut}
          value={formatIDR(finance.paidInRange)}
          hint={`${window.label} · ${finance.paidCountInRange > 0 ? `${formatInt(finance.paidCountInRange)} transfer` : "Belum ada pencairan"}`}
          icon={<Wallet className="h-4 w-4" />}
          href="/admin/payouts"
        />
        <KpiCard
          label={TERMS.earnedToWallet}
          value={formatIDR(finance.earnedToWalletInRange)}
          hint={window.label}
          icon={<Banknote className="h-4 w-4" />}
          tone="emerald"
        />
        <KpiCard
          label={`${TERMS.balanceAvailable} (saat ini)`}
          value={formatIDR(finance.balanceNow)}
          hint="Seluruh clipper"
          icon={<Banknote className="h-4 w-4" />}
          tone="emerald"
          href="/admin/clippers"
        />
        <KpiCard
          label={`${TERMS.pendingTransfer} (saat ini)`}
          value={formatIDR(finance.pendingPayoutAmount)}
          hint={finance.pendingPayoutCount > 0 ? `${formatInt(finance.pendingPayoutCount)} permintaan` : "Belum ada pencairan"}
          icon={<Wallet className="h-4 w-4" />}
          tone="amber"
          href="/admin/payouts?status=PENDING"
        />
        <KpiCard
          label={`${TERMS.accrued} (saat ini)`}
          value={formatIDR(finance.accruedNow)}
          hint={finance.accruedClippers > 0 ? `${formatInt(finance.accruedClippers)} clipper` : "Tidak ada"}
          icon={<CalendarClock className="h-4 w-4" />}
          tone="violet"
          href="/admin/settlements"
        />
      </div>

      <div className="mt-4 space-y-4 sm:mt-6 sm:space-y-6">
        <Card>
          <CardHeader
            title="Per bulan"
            description="Yang masih menunggu tutup buku, yang sudah masuk saldo, dan pencairan bulan itu. Pencairan di sini mencakup yang belum ditransfer."
            action={
              <div className="flex flex-wrap items-center gap-3 text-tremor-label font-medium">
                <Link href="/admin/settlements" className="inline-flex items-center gap-1 text-blue-600 hover:underline">
                  Tutup buku <ArrowRight className="h-3.5 w-3.5" aria-hidden />
                </Link>
                <Link href="/admin/payouts" className="inline-flex items-center gap-1 text-blue-600 hover:underline">
                  Pencairan <ArrowRight className="h-3.5 w-3.5" aria-hidden />
                </Link>
              </div>
            }
          />
          {monthRows.length === 0 ? (
            <EmptyState title="Belum ada bulan pada rentang ini" description="Perlebar tanggal, atau tunggu sampai ada pendapatan." className="py-10" />
          ) : (
            <>
              <ul className="divide-y divide-slate-100 md:hidden">
                {monthRows.map((row) => (
                  <li key={row.periodKey}>
                    <Link href={`/admin/settlements?period=${row.periodKey}`} className="block px-4 py-3.5 transition-colors active:bg-slate-50">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-slate-900">{row.label}</span>
                        <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" aria-hidden />
                      </div>
                      <div className="mt-2.5 grid grid-cols-3 gap-2 rounded-xl bg-slate-50/90 px-3 py-2.5">
                        <div className="min-w-0">
                          <p className="text-[11px] text-slate-500">Masuk saldo</p>
                          <p className="tabular mt-0.5 truncate text-xs font-semibold text-emerald-700 xs:text-sm">
                            {formatIDR(row.settledAmount)}
                          </p>
                        </div>
                        <div className="min-w-0">
                          <p className="text-[11px] text-slate-500">Pencairan</p>
                          <p className="tabular mt-0.5 truncate text-xs font-semibold text-slate-900 xs:text-sm">
                            {formatIDR(row.payoutAmount)}
                          </p>
                        </div>
                        <div className="min-w-0 text-right">
                          <p className="text-[11px] text-slate-500">Tutup buku</p>
                          <p className="tabular mt-0.5 truncate text-xs font-medium text-violet-700 xs:text-sm">
                            {row.unsettledAmount > 0 ? formatIDR(row.unsettledAmount) : <span className="text-slate-400">-</span>}
                          </p>
                        </div>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>

              <div className="hidden md:block">
                <Table>
                  <THead>
                    <tr>
                      <Th>Bulan</Th>
                      <Th className="text-right">{TERMS.accrued}</Th>
                      <Th className="text-right">Masuk saldo</Th>
                      <Th className="text-right">Pencairan</Th>
                    </tr>
                  </THead>
                  <TBody>
                    {monthRows.map((row) => (
                      <Tr key={row.periodKey}>
                        <Td>
                          <Link href={`/admin/settlements?period=${row.periodKey}`} className="font-medium text-slate-900 hover:text-blue-600">
                            {row.label}
                          </Link>
                        </Td>
                        <Td label={TERMS.accrued} className="tabular text-right">
                          {row.unsettledAmount > 0 ? formatIDR(row.unsettledAmount) : <span className="text-slate-300">-</span>}
                        </Td>
                        <Td label="Masuk saldo" className="tabular text-right font-medium text-emerald-700">
                          {formatIDR(row.settledAmount)}
                        </Td>
                        <Td label="Pencairan" className="tabular text-right">
                          {formatIDR(row.payoutAmount)}
                        </Td>
                      </Tr>
                    ))}
                  </TBody>
                </Table>
              </div>
            </>
          )}
          <Pagination basePath={BASE} params={searchParams} page={monthPg.page} pageCount={monthPg.pageCount} total={months.length} param="bulan" />
        </Card>

        <ClipperFinanceTable
          data={clippers}
          basePath={BASE}
          params={searchParams}
          variant="money"
          action={<SearchBox placeholder="Cari nama atau email" />}
        />
      </div>
    </>
  );
}
