import type { ReactNode } from "react";
import Link from "next/link";
import { CalendarClock, Clock3, Eye, Film, Megaphone, TrendingUp, X } from "lucide-react";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { KpiCard } from "@/components/ui/kpi-card";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { PlatformIcon } from "@/components/ui/brand";
import { FilterTabs, Pagination, buildHref } from "@/components/ui/query-links";
import { QuerySelect } from "@/components/ui/query-select";
import { Table, TBody, Td, Th, THead, Tr } from "@/components/ui/table";
import { PerformanceChart, PerformanceLegend } from "@/components/charts";
import { formatIDR, formatInt } from "@/lib/finance";
import { shortUrl } from "@/lib/format";
import { PERFORMANCE_RANGE_LABELS, PERFORMANCE_RANGES, TERMS, type PerformanceRange } from "@/lib/constants";
import { idParam, parsePage, pickParam, type SearchParams } from "@/lib/pagination";
import type { FilterOption, MonthlyHistoryRow, Performance } from "@/services/analytics";

/** Filter performa dari URL: ?range=&campaign=&video=&clipper= */
export function parsePerformanceParams(params: SearchParams) {
  return {
    range: (pickParam(params, "range", PERFORMANCE_RANGES) ?? "30d") as PerformanceRange,
    campaignId: idParam(params, "campaign"),
    submissionId: idParam(params, "video"),
    clipperId: idParam(params, "clipper"),
    videoPage: parsePage(params),
  };
}

type Variant = "clipper" | "admin";

export function PerformanceFilters({
  basePath,
  params,
  options,
  values,
  showClipper = false,
}: {
  basePath: string;
  params: SearchParams;
  options: { campaigns: FilterOption[]; videos: FilterOption[]; clippers: FilterOption[] };
  values: ReturnType<typeof parsePerformanceParams>;
  showClipper?: boolean;
}) {
  const active = Boolean(values.campaignId || values.submissionId || (showClipper && values.clipperId));
  return (
    <Card className="mb-5 sm:mb-6">
      <div className="flex flex-col gap-3 p-4 sm:p-5 lg:flex-row lg:items-end">
        <div className={`grid flex-1 gap-3 ${showClipper ? "sm:grid-cols-3" : "sm:grid-cols-2"}`}>
          {showClipper ? (
            <QuerySelect param="clipper" label="Clipper" value={values.clipperId} options={options.clippers} allLabel="Semua clipper" />
          ) : null}
          <QuerySelect param="campaign" label="Kampanye" value={values.campaignId} options={options.campaigns} allLabel="Semua kampanye" resets={["video"]} />
          <QuerySelect
            param="video"
            label="Video"
            value={values.submissionId}
            options={options.videos}
            allLabel={values.campaignId ? "Semua video di kampanye ini" : "Pilih kampanye dulu"}
            disabled={!values.campaignId}
          />
        </div>
        <div className="flex items-end justify-between gap-3">
          <div>
            <p className="mb-1 text-tremor-label font-medium text-slate-500">Rentang</p>
            <FilterTabs
              basePath={basePath}
              params={params}
              param="range"
              value={values.range === "30d" ? undefined : values.range}
              options={PERFORMANCE_RANGES.map((r) => ({ value: r === "30d" ? undefined : r, label: PERFORMANCE_RANGE_LABELS[r] }))}
            />
          </div>
          {active ? (
            <Link
              href={buildHref(basePath, params, { campaign: undefined, video: undefined, clipper: undefined, page: undefined })}
              className="mb-2.5 inline-flex shrink-0 items-center gap-1 rounded-full px-3 py-1.5 text-tremor-label font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            >
              <X className="h-3.5 w-3.5" aria-hidden /> Reset
            </Link>
          ) : null}
        </div>
      </div>
    </Card>
  );
}

export function PerformanceKpis({ data, variant }: { data: Performance; variant: Variant }) {
  const t = data.totals;
  const range = data.granularity === "month" ? "12 bulan terakhir" : `${data.series.length} hari terakhir`;
  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
      <KpiCard
        label={TERMS.viewsChecked}
        value={formatInt(t.views)}
        hint={`${range} · total ${formatInt(t.allTimeViews)}`}
        icon={<Eye className="h-4 w-4" />}
        tone="blue"
      />
      <KpiCard
        label={TERMS.earned}
        value={formatIDR(t.earned)}
        hint={t.accrued > 0 ? `${formatIDR(t.accrued)} ${TERMS.accrued.toLowerCase()}` : `Total ${formatIDR(t.allTimeEarned)}`}
        icon={<TrendingUp className="h-4 w-4" />}
        tone="emerald"
      />
      <KpiCard
        label="Perkiraan"
        value={formatIDR(t.estimate)}
        hint={t.estimateViews > 0 ? `${formatInt(t.estimateViews)} views menunggu verifikasi` : "Tidak ada yang menunggu"}
        icon={<Clock3 className="h-4 w-4" />}
        tone="amber"
      />
      <KpiCard
        label={variant === "clipper" ? "Kampanye diikuti" : "Kampanye"}
        value={formatInt(t.campaignsJoined)}
        hint={`${formatInt(t.activeVideos)} video aktif · ${formatInt(t.videos)} video dihitung`}
        icon={<Megaphone className="h-4 w-4" />}
        tone="violet"
      />
    </div>
  );
}

export function PerformanceChartCard({
  data,
  title = "Views dan pendapatan",
  action,
  showTotals = false,
}: {
  data: Performance;
  title?: string;
  action?: ReactNode;
  /** Tampilkan ringkasan angka di atas grafik (untuk halaman tanpa kartu KPI performa). */
  showTotals?: boolean;
}) {
  const hasEstimate = data.series.some((p) => p.estimate > 0);
  const t = data.totals;
  return (
    <Card>
      <CardHeader title={title} description={data.granularity === "month" ? "Per bulan" : "Per hari"} action={action} />
      <CardBody>
        {showTotals ? (
          <dl className="mb-4 flex flex-wrap gap-x-8 gap-y-3">
            <div>
              <dt className="text-tremor-label text-slate-500">{TERMS.viewsChecked}</dt>
              <dd className="tabular text-xl font-semibold text-slate-900">{formatInt(t.views)}</dd>
            </div>
            <div>
              <dt className="text-tremor-label text-slate-500">{TERMS.earned}</dt>
              <dd className="tabular text-xl font-semibold text-slate-900">{formatIDR(t.earned)}</dd>
            </div>
            {t.estimate > 0 ? (
              <div>
                <dt className="text-tremor-label text-slate-500">Perkiraan tambahan</dt>
                <dd className="tabular text-xl font-semibold text-amber-600">+{formatIDR(t.estimate)}</dd>
              </div>
            ) : null}
          </dl>
        ) : null}
        <PerformanceLegend showEstimate={hasEstimate} className="mb-3" />
        <PerformanceChart data={data.series} className="h-56 sm:h-72" />
      </CardBody>
    </Card>
  );
}

export function CampaignPerformanceTable({ data, basePath, params }: { data: Performance; basePath: string; params: SearchParams }) {
  return (
    <Card>
      <CardHeader title="Per kampanye" description="Views dan pendapatan pada rentang terpilih, serta totalnya" />
      {data.byCampaign.length === 0 ? (
        <EmptyState title="Belum ada kampanye" description="Data muncul setelah video disetujui dan views mulai dihitung." className="py-10" />
      ) : (
        <Table>
          <THead>
            <tr>
              <Th>Kampanye</Th>
              <Th className="text-right">Video</Th>
              <Th className="text-right">Views</Th>
              <Th className="text-right">Pendapatan</Th>
              <Th className="text-right">Perkiraan</Th>
            </tr>
          </THead>
          <TBody>
            {data.byCampaign.map((c) => (
              <Tr key={c.campaignId}>
                <Td>
                  <Link
                    href={buildHref(basePath, params, { campaign: c.campaignId, video: undefined, page: undefined })}
                    className="block max-w-[280px] truncate font-medium text-slate-900 hover:text-blue-600"
                  >
                    {c.title}
                  </Link>
                  <div className="mt-1">
                    <StatusBadge kind="settlementMode" value={c.settlementMode} />
                  </div>
                </Td>
                <Td label="Video" className="tabular text-right">{formatInt(c.videos)}</Td>
                <Td label="Views" className="tabular text-right">
                  <span className="font-medium text-slate-900">{formatInt(c.views)}</span>
                  <p className="text-tremor-label text-slate-400">total {formatInt(c.allTimeViews)}</p>
                </Td>
                <Td label="Pendapatan" className="tabular text-right">
                  <span className="font-medium text-emerald-700">{formatIDR(c.earned)}</span>
                  <p className="text-tremor-label text-slate-400">total {formatIDR(c.allTimeEarned)}</p>
                </Td>
                <Td label="Perkiraan" className="tabular text-right">
                  {c.estimate > 0 ? <span className="text-amber-700">+{formatIDR(c.estimate)}</span> : <span className="text-slate-300">-</span>}
                </Td>
              </Tr>
            ))}
          </TBody>
        </Table>
      )}
    </Card>
  );
}

export function VideoPerformanceTable({
  data,
  basePath,
  params,
  variant,
}: {
  data: Performance;
  basePath: string;
  params: SearchParams;
  variant: Variant;
}) {
  return (
    <Card>
      <CardHeader title="Per video" description="Diurutkan dari views terbanyak" />
      {data.byVideo.length === 0 ? (
        <EmptyState title="Belum ada video" description="Video yang sudah disetujui akan tampil di sini." icon={<Film className="h-5 w-5" />} className="py-10" />
      ) : (
        <Table>
          <THead>
            <tr>
              <Th>Video</Th>
              <Th className="text-right">Views</Th>
              <Th className="text-right">Pendapatan</Th>
              <Th className="text-right">Perkiraan</Th>
            </tr>
          </THead>
          <TBody>
            {data.byVideo.map((v) => (
              <Tr key={v.submissionId}>
                <Td>
                  <div className="flex items-start gap-2.5">
                    <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-tremor-small bg-slate-100 text-slate-600">
                      <PlatformIcon platform={v.platform} className="h-3.5 w-3.5" />
                    </span>
                    <div className="min-w-0">
                      <a href={v.videoUrl} target="_blank" rel="noopener noreferrer" className="block max-w-[260px] truncate font-medium text-slate-900 hover:text-blue-600">
                        {shortUrl(v.videoUrl, 36)}
                      </a>
                      <Link
                        href={buildHref(basePath, params, { campaign: v.campaignId, video: v.submissionId, page: undefined })}
                        className="block max-w-[260px] truncate text-tremor-label text-slate-500 hover:text-blue-600"
                      >
                        {variant === "admin" ? `${v.clipperName} · ` : ""}
                        {v.campaignTitle}
                      </Link>
                      {v.status === "CUTOFF_REACHED" ? (
                        <div className="mt-1">
                          <StatusBadge kind="submission" value={v.status} />
                        </div>
                      ) : null}
                    </div>
                  </div>
                </Td>
                <Td label="Views" className="tabular text-right">
                  <span className="font-medium text-slate-900">{formatInt(v.allTimeViews)}</span>
                  <p className="text-tremor-label text-slate-400">+{formatInt(v.views)} di rentang ini</p>
                </Td>
                <Td label="Pendapatan" className="tabular text-right">
                  <span className="font-medium text-emerald-700">{formatIDR(v.allTimeEarned)}</span>
                  <p className="text-tremor-label text-slate-400">+{formatIDR(v.earned)} di rentang ini</p>
                </Td>
                <Td label="Perkiraan" className="tabular text-right">
                  {v.estimate > 0 ? (
                    <>
                      <span className="text-amber-700">+{formatIDR(v.estimate)}</span>
                      <p className="text-tremor-label text-slate-400">{formatInt(v.estimateViews)} views</p>
                    </>
                  ) : (
                    <span className="text-slate-300">-</span>
                  )}
                </Td>
              </Tr>
            ))}
          </TBody>
        </Table>
      )}
      <Pagination basePath={basePath} params={params} page={data.videoPage} pageCount={data.videoPageCount} total={data.videoTotal} />
    </Card>
  );
}

export function MonthlyHistoryTable({ rows, title = "Riwayat per bulan" }: { rows: MonthlyHistoryRow[]; title?: string }) {
  return (
    <Card>
      <CardHeader title={title} description="Views dan pendapatan yang dihitung setiap bulan" />
      {rows.length === 0 ? (
        <EmptyState title="Belum ada riwayat" icon={<CalendarClock className="h-5 w-5" />} className="py-10" />
      ) : (
        <Table>
          <THead>
            <tr>
              <Th>Bulan</Th>
              <Th className="text-right">Kampanye</Th>
              <Th className="text-right">Video</Th>
              <Th className="text-right">Views</Th>
              <Th className="text-right">Pendapatan</Th>
              <Th>Status</Th>
            </tr>
          </THead>
          <TBody>
            {rows.map((r) => (
              <Tr key={r.periodKey}>
                <Td className="font-medium text-slate-900">{r.label}</Td>
                <Td label="Kampanye" className="tabular text-right">{formatInt(r.campaigns)}</Td>
                <Td label="Video" className="tabular text-right">{formatInt(r.videos)}</Td>
                <Td label="Views" className="tabular text-right">{formatInt(r.views)}</Td>
                <Td label="Pendapatan" className="tabular text-right font-medium text-emerald-700">{formatIDR(r.earned)}</Td>
                <Td label="Status">
                  {r.accrued > 0 ? (
                    <Badge color="violet" dot>
                      {formatIDR(r.accrued)} {TERMS.accrued.toLowerCase()}
                    </Badge>
                  ) : (
                    <Badge color="emerald" dot>
                      Masuk saldo
                    </Badge>
                  )}
                </Td>
              </Tr>
            ))}
          </TBody>
        </Table>
      )}
    </Card>
  );
}
