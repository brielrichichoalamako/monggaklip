import Link from "next/link";
import { Activity, ExternalLink, Gauge, RadioTower, Timer } from "lucide-react";
import { Card, CardHeader } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { KpiCard } from "@/components/ui/kpi-card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { EmptyState } from "@/components/ui/empty-state";
import { SearchBox } from "@/components/ui/search-box";
import { Pagination } from "@/components/ui/query-links";
import { PlatformIcon } from "@/components/ui/brand";
import { Table, TBody, Td, Th, THead, Tr } from "@/components/ui/table";
import { ManualViewsButton } from "@/components/admin/SubmissionActions";
import { SyncViewsButton } from "@/components/admin/SyncViewsButton";
import { ReadingsQueue, type ReadingRowData } from "@/components/admin/ReadingsQueue";
import { ScrapeLogList } from "@/components/admin/ScrapeLogList";
import { requireRole } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { formatIDR, formatInt } from "@/lib/finance";
import { formatDateTime, formatRelative, shortUrl } from "@/lib/format";
import { parsePage, searchQuery, type SearchParams } from "@/lib/pagination";
import { effectiveSyncMode, getEffectiveQuotaUsed } from "@/lib/scrapePolicy";
import { PLATFORM_LABELS, PLATFORMS, SCRAPER_SOURCE_LABELS, VIEW_SYNC_MODE_LABELS } from "@/lib/constants";
import { getPlatformConfig } from "@/services/platformConfig";
import { isPlatformScrapable } from "@/services/scraper";
import { listRecentSnapshots, listSubmissionsAdmin } from "@/services/submissions";
import { listPendingReadings, pendingReadingStats } from "@/services/viewReadings";
import { recentScrapeLogs } from "@/services/scrapeLogs";
import { parseFlags } from "@/lib/viewReview";

export const metadata = { title: "Verifikasi views" };

export default async function AdminViewsPage({ searchParams }: { searchParams: SearchParams }) {
  await requireRole("ADMIN");
  const [cfg, data, snapshots, logs, tracked, pendingRows, pendingStats] = await Promise.all([
    getPlatformConfig(),
    listSubmissionsAdmin({ status: "APPROVED", q: searchQuery(searchParams), page: parsePage(searchParams), orderBy: "stale" }),
    listRecentSnapshots(10),
    recentScrapeLogs(10),
    prisma.clipSubmission.count({ where: { status: "APPROVED" } }),
    listPendingReadings(),
    pendingReadingStats(),
  ]);

  const now = new Date();
  const queue: ReadingRowData[] = pendingRows.map((r) => ({
    id: r.id,
    platform: r.submission.platform as ReadingRowData["platform"],
    videoUrl: r.submission.videoUrl,
    videoLabel: shortUrl(r.submission.videoUrl, 30),
    campaignId: r.submission.campaign.id,
    campaignTitle: r.submission.campaign.title,
    clipperName: r.submission.clipper.name,
    username: r.submission.socialAccount.username,
    previousViews: r.previousViews,
    latestViews: r.latestViews,
    deltaViews: r.deltaViews,
    earnings: Number(r.estimatedEarnings),
    cpm: Number(r.cpmApplied),
    flags: parseFlags(r.flags),
    recommendation: r.recommendation === "APPROVE" ? "APPROVE" : "CHECK",
    scrapedLabel: formatRelative(r.createdAt, now),
    held: r.status === "HELD",
  }));

  const scrapable = Object.fromEntries(
    await Promise.all(PLATFORMS.map(async (p) => [p, await isPlatformScrapable(p)] as const)),
  ) as Record<(typeof PLATFORMS)[number], boolean>;

  const quotaUsed = getEffectiveQuotaUsed({
    viewSyncMode: cfg.viewSyncMode,
    dailyScrapeQuota: cfg.row.dailyScrapeQuota,
    scrapeIntervalHours: cfg.row.scrapeIntervalHours,
    quotaUsedToday: cfg.row.quotaUsedToday,
    quotaResetAt: cfg.row.quotaResetAt,
  });
  const quotaLimit = cfg.row.dailyScrapeQuota;
  const lastLog = logs[0];

  return (
    <>
      <PageHeader
        title="Verifikasi views"
        description="Views hasil scraper tidak langsung masuk ke saldo clipper. Admin memeriksa dan menyetujui dulu, atau mengisi views manual."
        actions={<SyncViewsButton />}
      />

      <div className="grid gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-4">
        <KpiCard
          label="Kuota scraper hari ini"
          value={`${formatInt(quotaUsed)} / ${formatInt(quotaLimit)}`}
          icon={<Gauge className="h-4 w-4" />}
          footer={<Progress value={quotaLimit > 0 ? quotaUsed / quotaLimit : 1} />}
        />
        <KpiCard label="Mode sinkronisasi" value={<span className="text-xl">{VIEW_SYNC_MODE_LABELS[cfg.viewSyncMode]}</span>} hint={`Interval ${cfg.row.scrapeIntervalHours} jam per video`} icon={<Timer className="h-4 w-4" />} tone="violet" href="/admin/settings" />
        <KpiCard label="Video dipantau" value={formatInt(tracked)} hint="Setoran disetujui di kampanye aktif" icon={<Activity className="h-4 w-4" />} tone="emerald" />
        <KpiCard
          label="Scrape terakhir"
          value={<span className="text-xl">{lastLog ? lastLog.relative : "Belum pernah"}</span>}
          hint={lastLog ? (lastLog.success ? "Berhasil" : "Gagal") : "Jalankan sync atau atur cron"}
          icon={<RadioTower className="h-4 w-4" />}
          tone={lastLog && !lastLog.success ? "red" : "slate"}
        />
      </div>

      <Card className="mt-6">
        <CardHeader
          title="Menunggu persetujuan"
          description={
            pendingStats.count > 0
              ? `${formatInt(pendingStats.count)} video · ${formatIDR(pendingStats.earnings)} belum masuk ke saldo clipper. Periksa lalu ceklis untuk menyetujui.${pendingStats.held > 0 ? ` ${formatInt(pendingStats.held)} ditahan.` : ""}`
              : pendingStats.held > 0
                ? `Tidak ada yang menunggu. ${formatInt(pendingStats.held)} video ditahan dan belum dibaca ulang.`
                : "Hasil scraper yang perlu kamu setujui sebelum saldo clipper bertambah."
          }
        />
        {queue.length === 0 ? (
          <EmptyState title="Tidak ada yang menunggu" description="Hasil sync berikutnya yang menambah pendapatan akan muncul di sini." className="py-8" />
        ) : (
          <ReadingsQueue rows={queue} />
        )}
      </Card>

      <Card className="mt-6">
        <CardHeader title="Status scraper per platform" description="Satu token Apify dipakai TikTok dan Instagram. YouTube memakai kunci Google terpisah, diisi di Pengaturan." />
        <div className="grid divide-y divide-slate-100 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          {PLATFORMS.map((p) => {
            const enabled = cfg.overrides[p]?.enabled !== false;
            const configured = scrapable[p];
            const mode = effectiveSyncMode(p, cfg.viewSyncMode, cfg.overrides);
            return (
              <div key={p} className="flex items-start gap-3 px-5 py-4">
                <span className="flex h-9 w-9 items-center justify-center rounded-tremor-small bg-slate-100 text-slate-700">
                  <PlatformIcon platform={p} />
                </span>
                <div className="min-w-0">
                  <p className="font-medium text-slate-900">{PLATFORM_LABELS[p]}</p>
                  <p className="text-tremor-label text-slate-500">{SCRAPER_SOURCE_LABELS[p]}</p>
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    {!enabled ? (
                      <Badge color="slate">Nonaktif</Badge>
                    ) : configured && mode !== "MANUAL" ? (
                      <Badge color="emerald" dot>
                        Otomatis
                      </Badge>
                    ) : (
                      <Badge color="amber" dot>
                        Input manual
                      </Badge>
                    )}
                    <Badge color="slate">{VIEW_SYNC_MODE_LABELS[mode]}</Badge>
                  </div>
                  {!configured && enabled ? (
                    <p className="mt-1.5 text-tremor-label text-slate-500">
                      {p === "YOUTUBE"
                        ? "Isi YouTube Data API di Pengaturan. Sambungan Apify tidak mengisi kolom ini."
                        : "Isi token Apify di Pengaturan agar views terambil otomatis."}
                    </p>
                  ) : null}
                </div>
              </div>
            );
          })}
        </div>
      </Card>

      <Card className="mt-6">
        <CardHeader
          title="Video yang dipantau"
          description="Diurutkan dari yang paling lama belum diperbarui."
          actionClassName="max-sm:w-full"
          action={<SearchBox placeholder="Cari link atau clipper" />}
        />
        {data.items.length === 0 ? (
          <EmptyState title="Belum ada video yang dipantau" description="Setujui setoran clipper agar views mulai dihitung." />
        ) : (
          <Table>
            <THead>
              <tr>
                <Th>Video</Th>
                <Th>Clipper</Th>
                <Th className="text-right">Views</Th>
                <Th className="text-right">Terbayar</Th>
                <Th className="text-right">Pendapatan</Th>
                <Th>Diperbarui</Th>
                <Th className="text-right">Aksi</Th>
              </tr>
            </THead>
            <TBody>
              {data.items.map((s) => (
                <Tr key={s.id}>
                  <Td>
                    <div className="flex items-center gap-2">
                      <PlatformIcon platform={s.platform} className="text-slate-500" />
                      <a href={s.videoUrl} target="_blank" rel="noopener noreferrer" className="inline-flex max-w-[220px] items-center gap-1 truncate font-medium text-slate-900 hover:text-blue-600">
                        <span className="truncate">{shortUrl(s.videoUrl, 30)}</span>
                        <ExternalLink className="h-3 w-3 shrink-0" aria-hidden />
                      </a>
                    </div>
                    <Link href={`/admin/campaigns/${s.campaign.id}`} className="block max-w-[240px] truncate text-tremor-label text-slate-500 hover:text-blue-600">
                      {s.campaign.title}
                    </Link>
                  </Td>
                  <Td label="Clipper">
                    <p className="text-slate-900">{s.clipper.name}</p>
                    <p className="text-tremor-label text-slate-500">@{s.socialAccount.username}</p>
                  </Td>
                  <Td label="Views" className="tabular text-right font-medium text-slate-900">{formatInt(s.currentViews)}</Td>
                  <Td label="Terbayar" className="tabular text-right text-slate-500">{formatInt(s.paidViews)}</Td>
                  <Td label="Pendapatan" className="tabular text-right font-medium text-slate-900">{formatIDR(Number(s.totalEarned))}</Td>
                  <Td label="Diperbarui" className="whitespace-nowrap text-slate-500">{s.lastScrapedAt ? formatRelative(s.lastScrapedAt) : "Belum pernah"}</Td>
                  <Td className="text-right">
                    <ManualViewsButton submissionId={s.id} currentViews={s.currentViews} />
                  </Td>
                </Tr>
              ))}
            </TBody>
          </Table>
        )}
        <Pagination basePath="/admin/views" params={searchParams} page={data.page} pageCount={data.pageCount} total={data.total} />
      </Card>

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader title="Riwayat pencatatan views" description="10 snapshot terakhir" />
          {snapshots.length === 0 ? (
            <EmptyState title="Belum ada snapshot" className="py-8" />
          ) : (
            <ul className="divide-y divide-slate-100">
              {snapshots.map((s) => (
                <li key={s.id} className="flex items-center gap-3 px-4 py-3 sm:px-5">
                  <PlatformIcon platform={s.submission.platform} className="text-slate-400" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-tremor-default text-slate-900">
                      {s.submission.clipper.name} · <span className="text-slate-500">{s.submission.campaign.title}</span>
                    </p>
                    <p className="text-tremor-label text-slate-500">
                      {formatInt(s.recordedViews)} views · +{formatInt(s.deltaViews)} terbayar · {formatDateTime(s.createdAt)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="tabular text-tremor-default font-medium text-emerald-700">+{formatIDR(Number(s.calculatedEarnings))}</p>
                    <Badge color={s.source === "ADMIN_MANUAL" ? "amber" : "blue"}>{s.source === "ADMIN_MANUAL" ? "Manual" : "Otomatis"}</Badge>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <CardHeader
            title="Log scraper"
            description="10 panggilan API terakhir"
            action={
              <Link href="/admin/views/logs" className="text-tremor-label font-medium text-blue-600 hover:text-blue-700">
                Lihat semua log
              </Link>
            }
          />
          {logs.length === 0 ? (
            <EmptyState title="Belum ada log" description="Log muncul setelah sync otomatis berjalan." className="py-8" />
          ) : (
            <ScrapeLogList logs={logs} />
          )}
        </Card>
      </div>
    </>
  );
}
