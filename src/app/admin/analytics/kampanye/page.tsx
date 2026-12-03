import Link from "next/link";
import { ChevronLeft, ChevronRight, RotateCcw } from "lucide-react";
import { CampaignFinanceTable } from "@/components/admin/analytics-tables";
import { AnalyticsFilterBar, type ActiveFilterChip } from "@/components/analytics/AnalyticsFilterBar";
import { AnalyticsWindowControls, buildWindowBarData } from "@/components/analytics/AnalyticsWindowControls";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { KpiCard } from "@/components/ui/kpi-card";
import { StatusBadge } from "@/components/ui/badge";
import { PendingLink } from "@/components/ui/pending-link";
import { QuerySelect } from "@/components/ui/query-select";
import { SearchBox } from "@/components/ui/search-box";
import { Pagination, buildHref } from "@/components/ui/query-links";
import { Table, TBody, Td, Th, THead, Tr } from "@/components/ui/table";
import { requireRole } from "@/lib/auth/session";
import { windowFromParams } from "@/lib/analytics-window";
import { CAMPAIGN_STATUS_LABELS, CAMPAIGN_STATUSES } from "@/lib/constants";
import { formatIDR, formatInt } from "@/lib/finance";
import { idParam, parsePage, pickParam, searchQuery, type SearchParams } from "@/lib/pagination";
import { listCampaignClippers, listCampaignFinance } from "@/services/analytics";
import { getCampaign } from "@/services/campaigns";

export const metadata = { title: "Analitik kampanye" };

const BASE = "/admin/analytics/kampanye";

const SORT_LABELS = {
  pendapatan: "Pendapatan tertinggi",
  views: "Views terbanyak",
} as const;

const ANALYTICS_CAMPAIGN_STATUSES = CAMPAIGN_STATUSES.filter((s) => s !== "DRAFT");

export default async function AdminAnalyticsCampaignPage({ searchParams }: { searchParams: SearchParams }) {
  await requireRole("ADMIN");
  const window = windowFromParams(searchParams);
  const campaignId = idParam(searchParams, "campaign");
  const status = pickParam(searchParams, "status", ANALYTICS_CAMPAIGN_STATUSES);
  const sort = pickParam(searchParams, "urut", ["pendapatan", "views"] as const) ?? "pendapatan";
  const q = searchQuery(searchParams);
  const campaign = campaignId ? await getCampaign(campaignId) : null;

  if (campaign) {
    const clippers = await listCampaignClippers({ campaignId: campaign.id, page: parsePage(searchParams, "detail"), window });
    return (
      <>
        <div className="mb-3">
          <PendingLink
            href={buildHref(BASE, searchParams, { campaign: undefined, detail: undefined })}
            className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-tremor-label font-medium text-slate-600 shadow-tremor-input transition-colors hover:bg-slate-50 hover:text-slate-900"
          >
            <ChevronLeft className="h-3.5 w-3.5" aria-hidden /> Semua kampanye
          </PendingLink>
        </div>

        <Card className="mb-4 sm:mb-6">
          <div className="p-3.5 sm:p-5">
            <AnalyticsWindowControls basePath={BASE} params={searchParams} window={window} />
          </div>
        </Card>

        <div className="mb-4 flex flex-col gap-3 sm:mb-5 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0">
            <div className="mb-1.5">
              <StatusBadge kind="campaign" value={campaign.status} />
            </div>
            <h2 className="text-lg font-semibold text-slate-900">{campaign.title}</h2>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
            <Button asChild size="sm" variant="outline">
              <Link href={`/admin/campaigns/${campaign.id}`}>Kelola kampanye</Link>
            </Button>
            <Button asChild size="sm" variant="outline">
              <Link
                href={buildHref("/admin/analytics/performa", searchParams, {
                  campaign: campaign.id,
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

        <div className="mb-4 grid grid-cols-2 gap-2.5 sm:mb-6 sm:grid-cols-3 sm:gap-4">
          <KpiCard
            className="col-span-2 sm:col-span-1"
            label="Budget terpakai (saat ini)"
            value={formatIDR(campaign.usedBudget)}
            hint={`dari ${formatIDR(campaign.totalBudget)}`}
          />
          <KpiCard label="Clipper" value={formatInt(clippers.total)} hint="Yang mengikuti kampanye ini" />
          <KpiCard
            label="Pendapatan pada rentang"
            value={formatIDR(clippers.earnedInRange)}
            hint={`${formatInt(clippers.viewsInRange)} views · ${window.label}`}
            tone="emerald"
          />
        </div>

        <Card>
          <CardHeader title="Clipper di kampanye ini" description="Pendapatan pada rentang, plus total yang sudah dihitung." />
          {clippers.items.length === 0 ? (
            <EmptyState title="Belum ada clipper" description="Clipper muncul setelah ada setoran yang tidak ditolak." className="py-10" />
          ) : (
            <>
              <ul className="divide-y divide-slate-100 md:hidden">
                {clippers.items.map((row) => (
                  <li key={row.id}>
                    <Link
                      href={buildHref("/admin/analytics/clipper", searchParams, {
                        clipper: row.id,
                        campaign: undefined,
                        q: undefined,
                        status: undefined,
                        urut: undefined,
                        page: undefined,
                        detail: undefined,
                      })}
                      className="block px-4 py-3.5 transition-colors active:bg-slate-50"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate font-medium text-slate-900">{row.name}</span>
                        <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" aria-hidden />
                      </div>
                      <div className="mt-2.5 grid grid-cols-3 gap-2 rounded-xl bg-slate-50/90 px-3 py-2.5">
                        <div className="min-w-0">
                          <p className="text-[11px] text-slate-500">Views</p>
                          <p className="tabular mt-0.5 truncate text-xs font-semibold text-slate-900 xs:text-sm">
                            {formatInt(row.viewsInRange)}
                          </p>
                        </div>
                        <div className="min-w-0">
                          <p className="text-[11px] text-slate-500">Pendapatan</p>
                          <p className="tabular mt-0.5 truncate text-xs font-semibold text-emerald-700 xs:text-sm">
                            {formatIDR(row.earnedInRange)}
                          </p>
                        </div>
                        <div className="min-w-0 text-right">
                          <p className="text-[11px] text-slate-500">Total</p>
                          <p className="tabular mt-0.5 truncate text-xs font-medium text-slate-700 xs:text-sm">
                            {formatIDR(row.totalEarned)}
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
                      <Th>Clipper</Th>
                      <Th className="text-right">Views</Th>
                      <Th className="text-right">Pendapatan</Th>
                      <Th className="text-right">Total pendapatan</Th>
                    </tr>
                  </THead>
                  <TBody>
                    {clippers.items.map((row) => (
                      <Tr key={row.id}>
                        <Td>
                          <Link
                            href={buildHref("/admin/analytics/clipper", searchParams, {
                              clipper: row.id,
                              campaign: undefined,
                              q: undefined,
                              status: undefined,
                              urut: undefined,
                              page: undefined,
                              detail: undefined,
                            })}
                            className="font-medium text-slate-900 hover:text-blue-600"
                          >
                            {row.name}
                          </Link>
                        </Td>
                        <Td label="Views" className="tabular text-right">
                          {formatInt(row.viewsInRange)}
                        </Td>
                        <Td label="Pendapatan" className="tabular text-right font-medium text-emerald-700">
                          {formatIDR(row.earnedInRange)}
                        </Td>
                        <Td label="Total pendapatan" className="tabular text-right">
                          {formatIDR(row.totalEarned)}
                        </Td>
                      </Tr>
                    ))}
                  </TBody>
                </Table>
              </div>
            </>
          )}
          <Pagination basePath={BASE} params={searchParams} page={clippers.page} pageCount={clippers.pageCount} total={clippers.total} param="detail" />
        </Card>
      </>
    );
  }

  const data = await listCampaignFinance({
    q,
    status,
    sort,
    page: parsePage(searchParams),
    window,
  });

  const windowBar = buildWindowBarData(BASE, searchParams, window);
  const statusOptions = ANALYTICS_CAMPAIGN_STATUSES.map((value) => ({ value, label: CAMPAIGN_STATUS_LABELS[value] }));
  const sortOptions = [{ value: "views", label: SORT_LABELS.views }];

  const chips: ActiveFilterChip[] = [];
  if (status) {
    chips.push({
      key: "status",
      label: "Status",
      value: CAMPAIGN_STATUS_LABELS[status],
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

  return (
    <>
      {campaignId ? <p className="mb-4 text-tremor-default text-amber-700">Kampanye tidak ditemukan.</p> : null}
      <Card className="mb-4 sm:mb-6">
        <div className="p-3.5 sm:p-5">
          <AnalyticsFilterBar
            windowBar={windowBar}
            sheetTitle="Filter & urutkan kampanye"
            sheetDescription="Saring daftar kampanye berdasarkan status atau urutan angka."
            activeCount={chips.length}
            chips={chips}
            resetHref={resetHref}
            search={<SearchBox placeholder="Cari nama kampanye" reset={["detail"]} className="sm:w-full" />}
            desktopControls={
              <div className="flex flex-wrap items-end justify-between gap-3">
                <SearchBox placeholder="Cari nama kampanye" reset={["detail"]} className="w-64 lg:w-72" />

                <div className="flex flex-wrap items-end gap-3">
                  <QuerySelect
                    param="status"
                    label="Status"
                    value={status}
                    allLabel="Semua status"
                    options={statusOptions}
                    resets={["detail"]}
                    className="w-52"
                    selectClassName="sm:h-9"
                  />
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
                  label="Status kampanye"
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
      <CampaignFinanceTable data={data} basePath={BASE} params={searchParams} />
    </>
  );
}
