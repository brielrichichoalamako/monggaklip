import type { ReactNode } from "react";
import Link from "next/link";
import { CalendarClock, ChevronRight, Clock3, ExternalLink, Eye, Film, Megaphone, RotateCcw, TrendingUp } from "lucide-react";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { KpiCard } from "@/components/ui/kpi-card";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { PlatformIcon } from "@/components/ui/brand";
import { PendingLink } from "@/components/ui/pending-link";
import { Pagination, buildHref } from "@/components/ui/query-links";
import { QuerySelect } from "@/components/ui/query-select";
import { Table, TBody, Td, Th, THead, Tr } from "@/components/ui/table";
import { buildWindowBarData } from "@/components/analytics/AnalyticsWindowControls";
import { AnalyticsFilterBar, type ActiveFilterChip } from "@/components/analytics/AnalyticsFilterBar";
import { PerformanceChart, PerformanceLegend } from "@/components/charts";
import { windowFromParams } from "@/lib/analytics-window";
import { formatIDR, formatInt } from "@/lib/finance";
import { shortUrl } from "@/lib/format";
import { PERFORMANCE_RANGES, PLATFORM_LABELS, PLATFORMS, TERMS } from "@/lib/constants";
import { firstParam, idParam, PAGE_SIZE, paginate, parsePage, pickParam, type SearchParams } from "@/lib/pagination";
import type { FilterOption, MonthlyHistoryRow, Performance } from "@/services/analytics";

/** Filter performa dari URL: ?range=&campaign=&video=&clipper= */
export function parsePerformanceParams(params: SearchParams) {
  return {
    range: pickParam(params, "range", PERFORMANCE_RANGES),
    from: firstParam(params, "from"),
    to: firstParam(params, "to"),
    platform: pickParam(params, "platform", PLATFORMS),
    campaignId: idParam(params, "campaign"),
    submissionId: idParam(params, "video"),
    clipperId: idParam(params, "clipper"),
    videoPage: parsePage(params),
    campaignPage: parsePage(params, "detail"),
  };
}

type Variant = "clipper" | "admin";

export function PerformanceFilters({
  basePath,
  params,
  options,
  values,
  showClipper = false,
  showPlatform = false,
}: {
  basePath: string;
  params: SearchParams;
  options: { campaigns: FilterOption[]; videos: FilterOption[]; clippers: FilterOption[] };
  values: ReturnType<typeof parsePerformanceParams>;
  showClipper?: boolean;
  showPlatform?: boolean;
}) {
  const window = windowFromParams(params);
  const windowBar = buildWindowBarData(basePath, params, window);
  const listReset = ["detail", "bulan"];
  const resetHref = buildHref(basePath, params, {
    campaign: undefined,
    video: undefined,
    clipper: undefined,
    platform: undefined,
    page: undefined,
    detail: undefined,
    bulan: undefined,
  });

  const chips: ActiveFilterChip[] = [];
  if (showClipper && values.clipperId) {
    const label = options.clippers.find((c) => c.value === values.clipperId)?.label ?? "Terpilih";
    chips.push({
      key: "clipper",
      label: "Clipper",
      value: label,
      removeHref: buildHref(basePath, params, { clipper: undefined, video: undefined, page: undefined, detail: undefined, bulan: undefined }),
    });
  }
  if (values.campaignId) {
    const label = options.campaigns.find((c) => c.value === values.campaignId)?.label ?? "Terpilih";
    chips.push({
      key: "campaign",
      label: "Kampanye",
      value: label,
      removeHref: buildHref(basePath, params, { campaign: undefined, video: undefined, page: undefined, detail: undefined, bulan: undefined }),
    });
  }
  if (values.submissionId) {
    const label = options.videos.find((v) => v.value === values.submissionId)?.label ?? "Terpilih";
    chips.push({
      key: "video",
      label: "Video",
      value: label,
      removeHref: buildHref(basePath, params, { video: undefined, page: undefined, detail: undefined, bulan: undefined }),
    });
  }
  if (showPlatform && values.platform) {
    chips.push({
      key: "platform",
      label: "Platform",
      value: PLATFORM_LABELS[values.platform],
      removeHref: buildHref(basePath, params, { platform: undefined, video: undefined, page: undefined, detail: undefined, bulan: undefined }),
    });
  }

  const platformOptions = PLATFORMS.map((platform) => ({ value: platform, label: PLATFORM_LABELS[platform] }));

  function renderSelects(compact = false) {
    const selectClass = compact ? "sm:h-9" : undefined;
    return (
      <>
        {showClipper ? (
          <QuerySelect
            param="clipper"
            label="Clipper"
            value={values.clipperId}
            options={options.clippers}
            allLabel="Semua clipper"
            resets={["video", ...listReset]}
            selectClassName={selectClass}
          />
        ) : null}
        <QuerySelect
          param="campaign"
          label="Kampanye"
          value={values.campaignId}
          options={options.campaigns}
          allLabel="Semua kampanye"
          resets={["video", ...listReset]}
          selectClassName={selectClass}
        />
        <QuerySelect
          param="video"
          label="Video"
          value={values.submissionId}
          options={options.videos}
          allLabel={values.campaignId ? "Semua video di kampanye ini" : "Pilih kampanye dulu"}
          disabled={!values.campaignId}
          resets={listReset}
          selectClassName={selectClass}
        />
        {showPlatform ? (
          <QuerySelect
            param="platform"
            label="Platform"
            value={values.platform}
            options={platformOptions}
            allLabel="Semua platform"
            resets={["video", ...listReset]}
            selectClassName={selectClass}
          />
        ) : null}
      </>
    );
  }

  const gridCols =
    showClipper && showPlatform
      ? "md:grid-cols-2 xl:grid-cols-4"
      : showClipper || showPlatform
        ? "md:grid-cols-3"
        : "md:grid-cols-2";

  return (
    <Card className="mb-4 sm:mb-6">
      <div className="p-3.5 sm:p-5">
        <AnalyticsFilterBar
          windowBar={windowBar}
          sheetTitle="Filter performa"
          sheetDescription="Saring grafik dan tabel berdasarkan cakupan yang ingin dilihat."
          activeCount={chips.length}
          chips={chips}
          resetHref={resetHref}
          desktopControls={
            <div className="flex items-end gap-3">
              <div className={`grid flex-1 gap-3 ${gridCols}`}>{renderSelects(true)}</div>
              {chips.length > 0 ? (
                <PendingLink
                  href={resetHref}
                  className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-600 shadow-tremor-input transition-colors hover:bg-slate-50 hover:text-slate-900"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden /> Reset
                </PendingLink>
              ) : null}
            </div>
          }
          sheetControls={<div className="space-y-3.5">{renderSelects(false)}</div>}
        />
      </div>
    </Card>
  );
}

export function PerformanceKpis({ data, variant }: { data: Performance; variant: Variant }) {
  const t = data.totals;
  const range = data.rangeLabel;
  return (
    <div className="grid grid-cols-2 gap-2.5 sm:gap-4 xl:grid-cols-4">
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
        hint={
          variant === "admin" && t.accrued > 0
            ? `${range} · ${formatIDR(t.accrued)} ${TERMS.accrued.toLowerCase()} saat ini`
            : `${range} · total ${formatIDR(t.allTimeEarned)}`
        }
        icon={<TrendingUp className="h-4 w-4" />}
        tone="emerald"
      />
      <KpiCard
        label={`${TERMS.estimate} · saat ini`}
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
      <CardBody className="p-3.5 sm:p-5">
        {showTotals ? (
          <dl className="mb-4 grid grid-cols-2 gap-3 sm:flex sm:flex-wrap sm:gap-x-8 sm:gap-y-3">
            <div>
              <dt className="text-tremor-label text-slate-500">{TERMS.viewsChecked}</dt>
              <dd className="tabular text-lg font-semibold text-slate-900 sm:text-xl">{formatInt(t.views)}</dd>
            </div>
            <div>
              <dt className="text-tremor-label text-slate-500">{TERMS.earned}</dt>
              <dd className="tabular text-lg font-semibold text-slate-900 sm:text-xl">{formatIDR(t.earned)}</dd>
            </div>
            {t.estimate > 0 ? (
              <div className="col-span-2 sm:col-span-1">
                <dt className="text-tremor-label text-slate-500">Perkiraan tambahan</dt>
                <dd className="tabular text-lg font-semibold text-amber-600 sm:text-xl">+{formatIDR(t.estimate)}</dd>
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
        <>
          {/* Mobile-first card list */}
          <ul className="divide-y divide-slate-100 md:hidden">
            {data.byCampaign.map((c) => (
              <li key={c.campaignId}>
                <Link
                  href={buildHref(basePath, params, { campaign: c.campaignId, video: undefined, page: undefined, detail: undefined, bulan: undefined })}
                  className="block px-4 py-3.5 transition-colors active:bg-slate-50"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="line-clamp-2 font-medium text-slate-900">{c.title}</p>
                      <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                        <StatusBadge kind="settlementMode" value={c.settlementMode} />
                        <span className="text-tremor-label text-slate-500">{formatInt(c.videos)} video</span>
                      </div>
                    </div>
                    <ChevronRight className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" aria-hidden />
                  </div>

                  <div className="mt-3 grid grid-cols-2 gap-2 rounded-xl bg-slate-50/90 px-3 py-2.5">
                    <div className="min-w-0">
                      <p className="text-[11px] text-slate-500">Views</p>
                      <p className="tabular mt-0.5 text-sm font-semibold text-slate-900">{formatInt(c.views)}</p>
                      <p className="tabular text-[11px] text-slate-400">total {formatInt(c.allTimeViews)}</p>
                    </div>
                    <div className="min-w-0 text-right">
                      <p className="text-[11px] text-slate-500">Pendapatan</p>
                      <p className="tabular mt-0.5 text-sm font-semibold text-emerald-700">{formatIDR(c.earned)}</p>
                      <p className="tabular text-[11px] text-slate-400">total {formatIDR(c.allTimeEarned)}</p>
                    </div>
                  </div>

                  {c.estimate > 0 ? (
                    <div className="mt-2 flex items-center justify-between rounded-lg bg-amber-50/80 px-2.5 py-1.5 text-tremor-label">
                      <span className="text-amber-800">Perkiraan menunggu verifikasi</span>
                      <span className="tabular font-medium text-amber-700">+{formatIDR(c.estimate)}</span>
                    </div>
                  ) : null}
                </Link>
              </li>
            ))}
          </ul>

          {/* Desktop table */}
          <div className="hidden md:block">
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
                        href={buildHref(basePath, params, { campaign: c.campaignId, video: undefined, page: undefined, detail: undefined, bulan: undefined })}
                        className="block max-w-[280px] truncate font-medium text-slate-900 hover:text-blue-600"
                      >
                        {c.title}
                      </Link>
                      <div className="mt-1">
                        <StatusBadge kind="settlementMode" value={c.settlementMode} />
                      </div>
                    </Td>
                    <Td label="Video" className="tabular text-right">
                      {formatInt(c.videos)}
                    </Td>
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
          </div>
        </>
      )}
      <Pagination basePath={basePath} params={params} page={data.campaignPage} pageCount={data.campaignPageCount} total={data.campaignTotal} param="detail" />
    </Card>
  );
}

export function VideoPerformanceTable({
  data,
  basePath,
  params,
  variant,
  showAllTime = variant !== "clipper",
}: {
  data: Performance;
  basePath: string;
  params: SearchParams;
  variant: Variant;
  /**
   * Tampilkan total sepanjang waktu per video. Dimatikan di halaman clipper karena total per video
   * sudah ada di Setoran saya (satu sumber, tidak ditampilkan dua kali).
   */
  showAllTime?: boolean;
}) {
  return (
    <Card>
      <CardHeader
        title="Per video"
        description={
          showAllTime
            ? "Diurutkan dari views terbanyak"
            : "Views dan pendapatan pada rentang terpilih. Total per video ada di Setoran saya."
        }
      />
      {data.byVideo.length === 0 ? (
        <EmptyState title="Belum ada video" description="Video yang sudah disetujui akan tampil di sini." icon={<Film className="h-5 w-5" />} className="py-10" />
      ) : (
        <>
          {/* Mobile-first card list */}
          <ul className="divide-y divide-slate-100 md:hidden">
            {data.byVideo.map((v) => (
              <li key={v.submissionId} className="px-4 py-3.5">
                <div className="flex items-start gap-2.5">
                  <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600">
                    <PlatformIcon platform={v.platform} className="h-4 w-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <a
                      href={v.videoUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex max-w-full items-center gap-1 font-medium text-slate-900 hover:text-blue-600"
                    >
                      <span className="truncate">{shortUrl(v.videoUrl, 36)}</span>
                      <ExternalLink className="h-3 w-3 shrink-0 text-slate-400" aria-hidden />
                    </a>
                    <Link
                      href={buildHref(basePath, params, { campaign: v.campaignId, video: v.submissionId, page: undefined, detail: undefined, bulan: undefined })}
                      className="mt-0.5 block truncate text-tremor-label text-slate-500 hover:text-blue-600"
                    >
                      {variant === "admin" ? `${v.clipperName} · ` : ""}
                      {v.campaignTitle}
                    </Link>
                    {v.status === "CUTOFF_REACHED" ? (
                      <div className="mt-1.5">
                        <StatusBadge kind="submission" value={v.status} />
                      </div>
                    ) : null}
                  </div>
                </div>

                <div className="mt-3 grid grid-cols-2 gap-2 rounded-xl bg-slate-50/90 px-3 py-2.5">
                  {showAllTime ? (
                    <>
                      <div className="min-w-0">
                        <p className="text-[11px] text-slate-500">Views</p>
                        <p className="tabular mt-0.5 text-sm font-semibold text-slate-900">{formatInt(v.allTimeViews)}</p>
                        <p className="tabular text-[11px] text-slate-400">+{formatInt(v.views)} di rentang ini</p>
                      </div>
                      <div className="min-w-0 text-right">
                        <p className="text-[11px] text-slate-500">Pendapatan</p>
                        <p className="tabular mt-0.5 text-sm font-semibold text-emerald-700">{formatIDR(v.allTimeEarned)}</p>
                        <p className="tabular text-[11px] text-slate-400">+{formatIDR(v.earned)} di rentang ini</p>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="min-w-0">
                        <p className="text-[11px] text-slate-500">Views di rentang</p>
                        <p className="tabular mt-0.5 text-sm font-semibold text-slate-900">+{formatInt(v.views)}</p>
                      </div>
                      <div className="min-w-0 text-right">
                        <p className="text-[11px] text-slate-500">Pendapatan di rentang</p>
                        <p className="tabular mt-0.5 text-sm font-semibold text-emerald-700">+{formatIDR(v.earned)}</p>
                      </div>
                    </>
                  )}
                </div>

                {v.estimate > 0 ? (
                  <div className="mt-2 flex items-center justify-between rounded-lg bg-amber-50/80 px-2.5 py-1.5 text-tremor-label">
                    <span className="text-amber-800">Perkiraan ({formatInt(v.estimateViews)} views)</span>
                    <span className="tabular font-medium text-amber-700">+{formatIDR(v.estimate)}</span>
                  </div>
                ) : null}
              </li>
            ))}
          </ul>

          {/* Desktop table */}
          <div className="hidden md:block">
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
                            href={buildHref(basePath, params, { campaign: v.campaignId, video: v.submissionId, page: undefined, detail: undefined, bulan: undefined })}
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
                    {showAllTime ? (
                      <>
                        <Td label="Views" className="tabular text-right">
                          <span className="font-medium text-slate-900">{formatInt(v.allTimeViews)}</span>
                          <p className="text-tremor-label text-slate-400">+{formatInt(v.views)} di rentang ini</p>
                        </Td>
                        <Td label="Pendapatan" className="tabular text-right">
                          <span className="font-medium text-emerald-700">{formatIDR(v.allTimeEarned)}</span>
                          <p className="text-tremor-label text-slate-400">+{formatIDR(v.earned)} di rentang ini</p>
                        </Td>
                      </>
                    ) : (
                      <>
                        <Td label="Views" className="tabular text-right font-medium text-slate-900">
                          +{formatInt(v.views)}
                        </Td>
                        <Td label="Pendapatan" className="tabular text-right font-medium text-emerald-700">
                          +{formatIDR(v.earned)}
                        </Td>
                      </>
                    )}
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
          </div>
        </>
      )}
      <Pagination basePath={basePath} params={params} page={data.videoPage} pageCount={data.videoPageCount} total={data.videoTotal} />
    </Card>
  );
}

export function MonthlyHistoryTable({
  rows,
  title = "Riwayat per bulan",
  basePath,
  params,
}: {
  rows: MonthlyHistoryRow[];
  title?: string;
  basePath: string;
  params: SearchParams;
}) {
  const page = parsePage(params, "bulan");
  const pg = paginate(page, rows.length);
  const slice = rows.slice(pg.skip, pg.skip + PAGE_SIZE);
  return (
    <Card>
      <CardHeader title={title} description="Views dan pendapatan pada rentang yang dipilih" />
      {slice.length === 0 ? (
        <EmptyState title="Belum ada riwayat" icon={<CalendarClock className="h-5 w-5" />} className="py-10" />
      ) : (
        <>
          {/* Mobile-first card list */}
          <ul className="divide-y divide-slate-100 md:hidden">
            {slice.map((r) => (
              <li key={r.periodKey} className="px-4 py-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-medium text-slate-900">{r.label}</p>
                  {r.accrued > 0 ? (
                    <Badge color="violet" dot>
                      {formatIDR(r.accrued)} {TERMS.accrued.toLowerCase()}
                    </Badge>
                  ) : (
                    <Badge color="emerald" dot>
                      Masuk saldo
                    </Badge>
                  )}
                </div>

                <div className="mt-3 grid grid-cols-3 gap-2 rounded-xl bg-slate-50/90 px-3 py-2.5">
                  <div className="min-w-0">
                    <p className="text-[11px] text-slate-500">Pendapatan</p>
                    <p className="tabular mt-0.5 truncate text-xs font-semibold text-emerald-700 xs:text-sm">{formatIDR(r.earned)}</p>
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] text-slate-500">Views</p>
                    <p className="tabular mt-0.5 truncate text-xs font-semibold text-slate-900 xs:text-sm">{formatInt(r.views)}</p>
                  </div>
                  <div className="min-w-0 text-right">
                    <p className="text-[11px] text-slate-500">Aktivitas</p>
                    <p className="tabular mt-0.5 text-xs font-medium text-slate-700 xs:text-sm">
                      {formatInt(r.campaigns)} kmp · {formatInt(r.videos)} vid
                    </p>
                  </div>
                </div>
              </li>
            ))}
          </ul>

          {/* Desktop table */}
          <div className="hidden md:block">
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
                {slice.map((r) => (
                  <Tr key={r.periodKey}>
                    <Td className="font-medium text-slate-900">{r.label}</Td>
                    <Td label="Kampanye" className="tabular text-right">
                      {formatInt(r.campaigns)}
                    </Td>
                    <Td label="Video" className="tabular text-right">
                      {formatInt(r.videos)}
                    </Td>
                    <Td label="Views" className="tabular text-right">
                      {formatInt(r.views)}
                    </Td>
                    <Td label="Pendapatan" className="tabular text-right font-medium text-emerald-700">
                      {formatIDR(r.earned)}
                    </Td>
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
          </div>
        </>
      )}
      <Pagination basePath={basePath} params={params} page={pg.page} pageCount={pg.pageCount} total={rows.length} param="bulan" />
    </Card>
  );
}
