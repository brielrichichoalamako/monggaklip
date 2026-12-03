import Link from "next/link";
import { Activity, Gauge, RadioTower, ShieldCheck, Timer } from "lucide-react";
import { Card, CardHeader } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { KpiCard } from "@/components/ui/kpi-card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { EmptyState } from "@/components/ui/empty-state";
import { SearchBox } from "@/components/ui/search-box";
import { Pagination } from "@/components/ui/query-links";
import { PlatformIcon } from "@/components/ui/brand";
import { manualViewsReasonFor } from "@/services/viewSource";
import { SyncViewsButton } from "@/components/admin/SyncViewsButton";
import { ReadingsQueue, type ReadingRowData } from "@/components/admin/ReadingsQueue";
import { ScrapeLogList } from "@/components/admin/ScrapeLogList";
import { requireRole } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { formatIDR, formatInt } from "@/lib/finance";
import { formatDateTime, formatRelative, shortUrl } from "@/lib/format";
import { parsePage, searchQuery, type SearchParams } from "@/lib/pagination";
import { effectiveSyncMode, getEffectiveQuotaUsed } from "@/lib/scrapePolicy";
import { PLATFORM_LABELS, PLATFORMS, TERMS, VIEW_SYNC_MODE_LABELS } from "@/lib/constants";
import { getPlatformConfig } from "@/services/platformConfig";
import { isPlatformScrapable } from "@/services/scraper";
import { listMonitoredByClipper, listRecentSnapshots } from "@/services/submissions";
import { MonitoredClippers } from "@/components/admin/MonitoredClippers";
import { listPendingReadings, pendingReadingStats } from "@/services/viewReadings";
import { recentScrapeLogs } from "@/services/scrapeLogs";
import { parseFlags } from "@/lib/viewReview";

export const metadata = { title: "Verifikasi views" };

export default async function AdminViewsPage({ searchParams }: { searchParams: SearchParams }) {
  await requireRole("ADMIN");
  const [cfg, data, snapshots, logs, tracked, pendingRows, pendingStats] = await Promise.all([
    getPlatformConfig(),
    listMonitoredByClipper({ q: searchQuery(searchParams), page: parsePage(searchParams) }),
    listRecentSnapshots(10),
    recentScrapeLogs(10),
    prisma.clipSubmission.count({ where: { status: "APPROVED", campaign: { status: "ACTIVE" } } }),
    listPendingReadings(parsePage(searchParams, "queue")),
    pendingReadingStats(),
  ]);

  // Tombol input manual hanya muncul untuk video yang pengecekan otomatisnya tidak bisa jalan.
  const manualReasons = await manualViewsReasonFor(data.items.flatMap((c) => c.videos));

  const now = new Date();
  const queue: ReadingRowData[] = pendingRows.items.map((r) => ({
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
    monthly: r.submission.campaign.settlementMode === "MONTHLY",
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
        description="Pengecekan views yang wajar langsung dicatat. Hanya yang janggal (lonjakan, pendapatan besar, dan sejenisnya) muncul di sini untuk Anda tinjau."
        actions={<SyncViewsButton />}
      />

      <div className="grid gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-4">
        <KpiCard
          label={TERMS.autoCheckQuota}
          value={`${formatInt(quotaUsed)} / ${formatInt(quotaLimit)}`}
          icon={<Gauge className="h-4 w-4" />}
          href="/admin/settings?tab=views#penyedia"
          footer={<Progress value={quotaLimit > 0 ? Math.min(1, quotaUsed / quotaLimit) : 0} />}
        />
        <KpiCard label="Jadwal pengecekan" value={<span className="text-xl">{VIEW_SYNC_MODE_LABELS[cfg.viewSyncMode]}</span>} hint={`Tiap video dicek setiap ${cfg.row.scrapeIntervalHours} jam`} icon={<Timer className="h-4 w-4" />} tone="violet" href="/admin/settings?tab=views" />
        <KpiCard label="Video dipantau" value={formatInt(tracked)} hint="Setoran disetujui di kampanye aktif" icon={<Activity className="h-4 w-4" />} tone="emerald" />
        <KpiCard
          label="Pengecekan terakhir"
          value={<span className="text-xl">{lastLog ? lastLog.relative : "Belum pernah"}</span>}
          hint={lastLog ? (lastLog.success ? "Berhasil" : "Gagal") : "Klik Cek views sekarang untuk memulai"}
          icon={<RadioTower className="h-4 w-4" />}
          tone={lastLog && !lastLog.success ? "red" : "slate"}
        />
      </div>

      {queue.length === 0 ? (
        <div className="mt-6 flex items-center gap-3 rounded-2xl border border-slate-200/80 bg-white px-4 py-3 shadow-tremor-card sm:px-5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
            <ShieldCheck className="h-4 w-4" aria-hidden />
          </span>
          <p className="min-w-0 text-tremor-default text-slate-600">
            <span className="font-semibold text-slate-900">Perlu ditinjau: tidak ada.</span> Pengecekan yang wajar dicatat otomatis, yang janggal muncul di sini.
            {pendingStats.held > 0 ? ` ${formatInt(pendingStats.held)} video ditahan dan belum dibaca ulang.` : ""}
          </p>
        </div>
      ) : (
        <Card className="mt-6">
          <CardHeader
            title="Perlu ditinjau"
            description={
              pendingStats.count > 0
                ? `${formatInt(pendingStats.count)} video · ${formatIDR(pendingStats.earnings)} belum masuk ke saldo clipper. Periksa lalu ceklis untuk menyetujui.${pendingStats.held > 0 ? ` ${formatInt(pendingStats.held)} ditahan.` : ""}`
                : pendingStats.held > 0
                  ? `Tidak ada yang menunggu. ${formatInt(pendingStats.held)} video ditahan dan belum dibaca ulang.`
                  : "Hasil pengecekan views yang perlu disetujui sebelum menjadi pendapatan clipper."
            }
          />
          <ReadingsQueue rows={queue} />
          <Pagination
            basePath="/admin/views"
            params={searchParams}
            param="queue"
            page={pendingRows.page}
            pageCount={pendingRows.pageCount}
            total={pendingRows.total}
          />
        </Card>
      )}

      <Card className="mt-6">
        <CardHeader title={`${TERMS.autoCheck} per platform`} description="Semua platform memakai satu kunci yang diisi di Pengaturan." />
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
                    <p className="mt-1.5 text-tremor-label text-slate-500">Isi kunci pengecekan views di Pengaturan agar views terambil otomatis.</p>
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
          description="Per clipper, yang terbaru menyetor di atas. Buka satu clipper untuk melihat tiap video. Menunggu tutup buku = sudah tercatat, masuk saldo saat tutup buku. Views yang bertambah setelah tutup buku dihitung di periode berikutnya."
          actionClassName="max-sm:w-full"
          action={<SearchBox placeholder="Cari link atau clipper" />}
        />
        {data.items.length === 0 ? (
          <EmptyState title="Belum ada video yang dipantau" description="Setujui setoran clipper agar views mulai dihitung." />
        ) : (
          <MonitoredClippers clippers={data.items} manualReasons={manualReasons} />
        )}
        <Pagination basePath="/admin/views" params={searchParams} page={data.page} pageCount={data.pageCount} total={data.total} />
      </Card>

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <Card>
          <CardHeader title="Riwayat pencatatan views" description="10 pencatatan terakhir" />
          {snapshots.length === 0 ? (
            <EmptyState title="Belum ada pencatatan" className="py-8" />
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
                    <p
                      className={`tabular text-tremor-default font-medium ${
                        s.settlementStatus === "VOIDED"
                          ? "text-slate-400 line-through"
                          : s.settlementStatus === "UNSETTLED"
                            ? "text-violet-700"
                            : "text-emerald-700"
                      }`}
                      title={
                        s.settlementStatus === "VOIDED"
                          ? (s.voidReason ?? "Dihanguskan sebelum tutup buku")
                          : s.settlementStatus === "UNSETTLED"
                            ? TERMS.accrued
                            : undefined
                      }
                    >
                      +{formatIDR(Number(s.calculatedEarnings))}
                    </p>
                    {s.settlementStatus === "VOIDED" ? (
                      <Badge color="red">Dihanguskan</Badge>
                    ) : (
                      <Badge color={s.source === "ADMIN_MANUAL" ? "amber" : "blue"}>{s.source === "ADMIN_MANUAL" ? "Manual" : "Otomatis"}</Badge>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card>
          <CardHeader
            title={TERMS.autoCheckLog}
            description="10 pengecekan terakhir"
            action={
              <Link href="/admin/views/logs" className="text-tremor-label font-medium text-blue-600 hover:text-blue-700">
                Lihat semua
              </Link>
            }
          />
          {logs.length === 0 ? (
            <EmptyState title="Belum ada riwayat" description="Riwayat muncul setelah pengecekan otomatis berjalan." className="py-8" />
          ) : (
            <ScrapeLogList logs={logs} />
          )}
        </Card>
      </div>
    </>
  );
}
