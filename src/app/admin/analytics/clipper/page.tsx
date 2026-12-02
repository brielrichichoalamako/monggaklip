import Link from "next/link";
import { ChevronLeft, ChevronRight, Eye, RotateCcw, Wallet } from "lucide-react";
import { ClipperFinanceTable } from "@/components/admin/analytics-tables";
import { AnalyticsFilterBar, type ActiveFilterChip } from "@/components/analytics/AnalyticsFilterBar";
import { AnalyticsWindowControls, buildWindowBarData } from "@/components/analytics/AnalyticsWindowControls";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { KpiCard } from "@/components/ui/kpi-card";
import { PendingLink } from "@/components/ui/pending-link";
import { QuerySelect } from "@/components/ui/query-select";
import { SearchBox } from "@/components/ui/search-box";
import { Pagination, buildHref } from "@/components/ui/query-links";
import { Table, TBody, Td, Th, THead, Tr } from "@/components/ui/table";
import { requireRole } from "@/lib/auth/session";
import { windowFromParams } from "@/lib/analytics-window";
import { TERMS } from "@/lib/constants";
import { formatIDR, formatInt } from "@/lib/finance";
import { firstParam, idParam, parsePage, pickParam, searchQuery, type SearchParams } from "@/lib/pagination";
import { cn } from "@/lib/utils";
import { getClipperPaidInRange, getPerformance, listClipperFinance } from "@/services/analytics";
import { getClipperDetail } from "@/services/clippers";
import { getAccrued } from "@/services/settlements";
import { getWalletSummary } from "@/services/wallet";

export const metadata = { title: "Analitik clipper" };

const BASE = "/admin/analytics/clipper";

const STATUS_LABELS = {
  active: "Aktif",
  inactive: "Nonaktif",
} as const;

const SORT_LABELS = {
  pendapatan: "Pendapatan tertinggi",
  views: "Views terbanyak",
  dicairkan: TERMS.paidOut,
} as const;

export default async function AdminAnalyticsClipperPage({ searchParams }: { searchParams: SearchParams }) {
  await requireRole("ADMIN");
  const window = windowFromParams(searchParams);
  const clipperId = idParam(searchParams, "clipper");
  const status = pickParam(searchParams, "status", ["active", "inactive"] as const);
  const sort = pickParam(searchParams, "urut", ["pendapatan", "views", "dicairkan"] as const) ?? "pendapatan";
  const q = searchQuery(searchParams);

  const selected = clipperId ? await getClipperDetail(clipperId) : null;
  if (selected) {
    const [wallet, accrued, paidInRange, performance] = await Promise.all([
      getWalletSummary(selected.id),
      getAccrued(selected.id),
      getClipperPaidInRange(selected.id, window),
      getPerformance({
        clipperId: selected.id,
        range: firstParam(searchParams, "range"),
        from: firstParam(searchParams, "from"),
        to: firstParam(searchParams, "to"),
        campaignPage: parsePage(searchParams, "detail"),
      }),
    ]);
    const accruedByCampaign = new Map(accrued.byCampaign.map((row) => [row.campaignId, row.amount]));

    return (
      <>
        <div className="mb-3">
          <PendingLink
            href={buildHref(BASE, searchParams, { clipper: undefined, detail: undefined })}
            className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-tremor-label font-medium text-slate-600 shadow-tremor-input transition-colors hover:bg-slate-50 hover:text-slate-900"
          >
            <ChevronLeft className="h-3.5 w-3.5" aria-hidden /> Semua clipper
          </PendingLink>
        </div>

        <Card className="mb-4 sm:mb-6">
          <div className="p-3.5 sm:p-5">
            <AnalyticsWindowControls basePath={BASE} params={searchParams} window={window} />
          </div>
        </Card>

        <div className="mb-4 flex flex-col gap-3 sm:mb-5 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <h2 className="truncate text-lg font-semibold text-slate-900">{selected.name}</h2>
            <p className="truncate text-tremor-default text-slate-500">{selected.email}</p>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
            <Button asChild size="sm" variant="outline">
              <Link href={`/admin/clippers/${selected.id}`}>Kelola clipper</Link>
            </Button>
            <Button asChild size="sm" variant="outline">
              <Link
                href={buildHref("/admin/analytics/performa", searchParams, {
                  clipper: selected.id,
                  q: undefined,
                  status: undefined,
                  urut: undefined,
                  page: undefined,
                  detail: undefined,
                })}
              >
                Lihat performa
              </Link>
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:gap-4 xl:grid-cols-4">
          <KpiCard
            label={`${TERMS.balanceAvailable} (saat ini)`}
            value={formatIDR(wallet.balance)}
            hint={
              wallet.pendingPayout
                ? `${TERMS.pendingTransfer} ${formatIDR(wallet.pendingPayout.amountRequested)} · Total ${TERMS.paidOut.toLowerCase()} ${formatIDR(wallet.totalPaidOut)}`
                : `Total ${TERMS.paidOut.toLowerCase()} ${formatIDR(wallet.totalPaidOut)}`
            }
            icon={<Wallet className="h-4 w-4" />}
            tone="emerald"
          />
          <KpiCard label={TERMS.paidOut} value={formatIDR(paidInRange)} hint={window.label} icon={<Wallet className="h-4 w-4" />} />
          <KpiCard
            label={`${TERMS.accrued} (saat ini)`}
            value={formatIDR(accrued.total)}
            hint={accrued.total > 0 ? `Dari ${formatInt(accrued.byCampaign.length)} kampanye` : "Tidak ada"}
            icon={<Wallet className="h-4 w-4" />}
            tone="violet"
          />
          <KpiCard
            label="Pendapatan pada rentang"
            value={formatIDR(performance.totals.earned)}
            hint={`${window.label} · total ${formatIDR(performance.totals.allTimeEarned)} · ${formatInt(performance.totals.views)} views`}
            icon={<Eye className="h-4 w-4" />}
            tone="emerald"
          />
        </div>

        <div className="mt-4 space-y-4 sm:mt-6 sm:space-y-6">
          <Card>
            <CardHeader title="Kampanye yang diikuti" description={`${window.label}. Total pendapatan adalah seluruh yang sudah dihitung.`} />
            {performance.byCampaign.length === 0 ? (
              <EmptyState title="Belum ada kampanye" description="Kampanye muncul setelah video clipper ini disetujui." className="py-10" />
            ) : (
              <>
                <ul className="divide-y divide-slate-100 md:hidden">
                  {performance.byCampaign.map((row) => {
                    const rowAccrued = accruedByCampaign.get(row.campaignId) ?? 0;
                    return (
                      <li key={row.campaignId}>
                        <Link
                          href={buildHref("/admin/analytics/kampanye", searchParams, {
                            campaign: row.campaignId,
                            clipper: undefined,
                            q: undefined,
                            status: undefined,
                            urut: undefined,
                            page: undefined,
                            detail: undefined,
                          })}
                          className="block px-4 py-3.5 transition-colors active:bg-slate-50"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="line-clamp-2 font-medium text-slate-900">{row.title}</p>
                              <p className="mt-0.5 text-tremor-label text-slate-500">
                                {formatInt(row.videos)} video · {formatInt(row.views)} views
                              </p>
                            </div>
                            <ChevronRight className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" aria-hidden />
                          </div>
                          <div className="mt-2.5 grid grid-cols-2 gap-2 rounded-xl bg-slate-50/90 px-3 py-2.5">
                            <div className="min-w-0">
                              <p className="text-[11px] text-slate-500">Pendapatan</p>
                              <p className="tabular mt-0.5 text-sm font-semibold text-emerald-700">{formatIDR(row.earned)}</p>
                            </div>
                            <div className="min-w-0 text-right">
                              <p className="text-[11px] text-slate-500">Total pendapatan</p>
                              <p className="tabular mt-0.5 text-sm font-semibold text-slate-900">{formatIDR(row.allTimeEarned)}</p>
                            </div>
                          </div>
                          {rowAccrued > 0 ? (
                            <div className="mt-2 flex items-center justify-between rounded-lg bg-violet-50/80 px-2.5 py-1.5 text-tremor-label">
                              <span className="text-violet-800">{TERMS.accrued}</span>
                              <span className="tabular font-medium text-violet-700">{formatIDR(rowAccrued)}</span>
                            </div>
                          ) : null}
                        </Link>
                      </li>
                    );
                  })}
                </ul>

                <div className="hidden md:block">
                  <Table>
                    <THead>
                      <tr>
                        <Th>Kampanye</Th>
                        <Th className="text-right">Video</Th>
                        <Th className="text-right">Views</Th>
                        <Th className="text-right">Pendapatan</Th>
                        <Th className="text-right">Total pendapatan</Th>
                        <Th className="text-right">{TERMS.accrued}</Th>
                      </tr>
                    </THead>
                    <TBody>
                      {performance.byCampaign.map((row) => (
                        <Tr key={row.campaignId}>
                          <Td>
                            <Link
                              href={buildHref("/admin/analytics/kampanye", searchParams, {
                                campaign: row.campaignId,
                                clipper: undefined,
                                q: undefined,
                                status: undefined,
                                urut: undefined,
                                page: undefined,
                                detail: undefined,
                              })}
                              className="font-medium text-slate-900 hover:text-blue-600"
                            >
                              {row.title}
                            </Link>
                          </Td>
                          <Td label="Video" className="tabular text-right">
                            {formatInt(row.videos)}
                          </Td>
                          <Td label="Views" className="tabular text-right">
                            {formatInt(row.views)}
                          </Td>
                          <Td label="Pendapatan" className="tabular text-right font-medium text-emerald-700">
                            {formatIDR(row.earned)}
                          </Td>
                          <Td label="Total pendapatan" className="tabular text-right">
                            {formatIDR(row.allTimeEarned)}
                          </Td>
                          <Td label={TERMS.accrued} className="tabular text-right">
                            {(accruedByCampaign.get(row.campaignId) ?? 0) > 0 ? (
                              formatIDR(accruedByCampaign.get(row.campaignId) ?? 0)
                            ) : (
                              <span className="text-slate-300">-</span>
                            )}
                          </Td>
                        </Tr>
                      ))}
                    </TBody>
                  </Table>
                </div>
              </>
            )}
            <Pagination basePath={BASE} params={searchParams} page={performance.campaignPage} pageCount={performance.campaignPageCount} total={performance.campaignTotal} param="detail" />
          </Card>
        </div>
      </>
    );
  }

  const data = await listClipperFinance({
    q,
    status,
    sort,
    page: parsePage(searchParams),
    window,
  });

  const windowBar = buildWindowBarData(BASE, searchParams, window);
  const statusOptions = [
    { value: "active", label: STATUS_LABELS.active },
    { value: "inactive", label: STATUS_LABELS.inactive },
  ];
  const sortOptions = [
    { value: "views", label: SORT_LABELS.views },
    { value: "dicairkan", label: SORT_LABELS.dicairkan },
  ];

  const chips: ActiveFilterChip[] = [];
  if (status) {
    chips.push({
      key: "status",
      label: "Status",
      value: STATUS_LABELS[status],
      removeHref: buildHref(BASE, searchParams, { status: undefined, page: undefined, detail: undefined }),
    });
  }
  if (sort !== "pendapatan") {
    chips.push({
      key: "urut",
      label: "Urutkan",
      value: SORT_LABELS[sort],
      removeHref: buildHref(BASE, searchParams, { urut: undefined, page: undefined, detail: undefined }),
    });
  }

  const resetHref = buildHref(BASE, searchParams, { status: undefined, urut: undefined, q: undefined, page: undefined, detail: undefined });
  const hasDesktopReset = Boolean(status || sort !== "pendapatan" || q);

  const statusTabs: { value: "active" | "inactive" | undefined; label: string }[] = [
    { value: undefined, label: "Semua" },
    { value: "active", label: "Aktif" },
    { value: "inactive", label: "Nonaktif" },
  ];

  return (
    <>
      {clipperId ? <p className="mb-4 text-tremor-default text-amber-700">Clipper tidak ditemukan.</p> : null}
      <Card className="mb-4 sm:mb-6">
        <div className="p-3.5 sm:p-5">
          <AnalyticsFilterBar
            windowBar={windowBar}
            sheetTitle="Filter & urutkan clipper"
            sheetDescription="Saring daftar clipper berdasarkan status akun atau urutan angka."
            activeCount={chips.length}
            chips={chips}
            resetHref={resetHref}
            search={<SearchBox placeholder="Cari nama atau email" reset={["detail"]} className="sm:w-full" />}
            desktopControls={
              <div className="flex flex-wrap items-end justify-between gap-3">
                <SearchBox placeholder="Cari nama atau email" reset={["detail"]} className="w-64 lg:w-72" />

                <div className="flex flex-wrap items-end gap-3">
                  <div>
                    <p className="mb-1 text-tremor-label font-medium text-slate-500">Status</p>
                    <nav className="inline-flex items-center gap-1 rounded-xl bg-slate-100/90 p-1" aria-label="Status clipper">
                      {statusTabs.map((opt) => {
                        const active = (opt.value ?? "") === (status ?? "");
                        return (
                          <PendingLink
                            key={opt.value ?? "all"}
                            href={buildHref(BASE, searchParams, { status: opt.value, page: undefined, detail: undefined })}
                            aria-current={active ? "page" : undefined}
                            className={cn(
                              "inline-flex h-7 items-center whitespace-nowrap rounded-lg px-3 text-xs font-medium transition-all",
                              active ? "bg-white text-slate-900 shadow-sm ring-1 ring-slate-200/80" : "text-slate-600 hover:text-slate-900",
                            )}
                          >
                            {opt.label}
                          </PendingLink>
                        );
                      })}
                    </nav>
                  </div>

                  <QuerySelect
                    param="urut"
                    label="Urutkan"
                    value={sort === "pendapatan" ? undefined : sort}
                    allLabel={SORT_LABELS.pendapatan}
                    options={sortOptions}
                    resets={["detail"]}
                    className="w-48"
                    selectClassName="sm:h-9"
                  />

                  {hasDesktopReset ? (
                    <PendingLink
                      href={resetHref}
                      className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-600 shadow-tremor-input transition-colors hover:bg-slate-50 hover:text-slate-900"
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden /> Reset
                    </PendingLink>
                  ) : null}
                </div>
              </div>
            }
            sheetControls={
              <>
                <QuerySelect
                  param="status"
                  label="Status akun"
                  value={status}
                  allLabel="Semua status"
                  options={statusOptions}
                  resets={["detail"]}
                />
                <QuerySelect
                  param="urut"
                  label="Urutkan berdasarkan"
                  value={sort === "pendapatan" ? undefined : sort}
                  allLabel={SORT_LABELS.pendapatan}
                  options={sortOptions}
                  resets={["detail"]}
                />
              </>
            }
          />
        </div>
      </Card>
      <ClipperFinanceTable data={data} basePath={BASE} params={searchParams} variant="full" />
    </>
  );
}
