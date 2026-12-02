import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarClock, ChevronLeft, Landmark, Wallet } from "lucide-react";
import { Card, CardHeader } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { KpiCard } from "@/components/ui/kpi-card";
import { Badge } from "@/components/ui/badge";
import { PlatformIcon } from "@/components/ui/brand";
import { UserStatusToggle } from "@/components/admin/UserStatusToggle";
import {
  CampaignPerformanceTable,
  MonthlyHistoryTable,
  PerformanceChartCard,
  PerformanceFilters,
  PerformanceKpis,
  VideoPerformanceTable,
  parsePerformanceParams,
} from "@/components/analytics/PerformanceView";
import { requireRole } from "@/lib/auth/session";
import { formatIDR } from "@/lib/finance";
import { formatDate } from "@/lib/format";
import type { SearchParams } from "@/lib/pagination";
import { TERMS, type Platform } from "@/lib/constants";
import { windowFromParams } from "@/lib/analytics-window";
import { getMonthlyHistory, getPerformance, getPerformanceFilterOptions } from "@/services/analytics";
import { getClipperDetail } from "@/services/clippers";
import { getAccrued } from "@/services/settlements";
import { getWalletSummary } from "@/services/wallet";

export const metadata = { title: "Detail clipper" };

export default async function AdminClipperDetailPage({
  params,
  searchParams,
}: {
  params: { clipperId: string };
  searchParams: SearchParams;
}) {
  await requireRole("ADMIN");
  const clipper = await getClipperDetail(params.clipperId);
  if (!clipper) notFound();

  const values = parsePerformanceParams(searchParams);
  const filter = { clipperId: clipper.id, campaignId: values.campaignId, submissionId: values.submissionId, platform: values.platform };
  const basePath = `/admin/clippers/${clipper.id}`;
  const window = windowFromParams(searchParams);

  const [wallet, accrued, data, history, options] = await Promise.all([
    getWalletSummary(clipper.id),
    getAccrued(clipper.id),
    getPerformance({ ...filter, range: values.range, from: values.from, to: values.to, videoPage: values.videoPage, campaignPage: values.campaignPage }),
    getMonthlyHistory(filter, window),
    getPerformanceFilterOptions({ clipperId: clipper.id, campaignId: values.campaignId }),
  ]);

  return (
    <>
      <PageHeader
        eyebrow={
          <Link href="/admin/clippers" className="inline-flex items-center gap-1 hover:text-slate-700">
            <ChevronLeft className="h-3.5 w-3.5" aria-hidden /> Clipper
          </Link>
        }
        title={clipper.name}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <span className="break-all">{clipper.email}</span>
            {!clipper.isActive ? <Badge color="red">Nonaktif</Badge> : null}
            {!clipper.emailVerified ? <Badge color="amber">Email belum verifikasi</Badge> : null}
          </span>
        }
        actions={<UserStatusToggle userId={clipper.id} name={clipper.name} isActive={clipper.isActive} />}
      />

      <div className="mb-5 grid gap-4 sm:mb-6 sm:gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-1">
          <CardHeader title="Profil" description={`Bergabung ${formatDate(clipper.createdAt)}${clipper.whatsapp ? ` · WA ${clipper.whatsapp}` : ""}`} />
          <div className="space-y-4 p-4 sm:p-5">
            <div className="flex gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-tremor-small bg-slate-100 text-slate-600">
                <Landmark className="h-4 w-4" aria-hidden />
              </span>
              {clipper.bankAccount ? (
                <div className="min-w-0 text-tremor-default">
                  <p className="text-slate-900">{clipper.bankAccount.bankName}</p>
                  <p className="font-mono text-tremor-label text-slate-600">{clipper.bankAccount.accountNumber}</p>
                  <p className="text-tremor-label text-slate-500">a.n. {clipper.bankAccount.accountHolderName}</p>
                </div>
              ) : (
                <p className="self-center text-tremor-default text-slate-400">Belum mengisi rekening</p>
              )}
            </div>
            <div>
              <p className="mb-2 text-tremor-label font-medium text-slate-500">Akun media sosial terverifikasi</p>
              {clipper.socialAccounts.length === 0 ? (
                <p className="text-tremor-default text-slate-400">Belum ada</p>
              ) : (
                <ul className="flex flex-wrap gap-1.5">
                  {clipper.socialAccounts.map((a) => (
                    <li key={a.id}>
                      <a
                        href={a.profileUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-tremor-label text-slate-700 hover:border-slate-300 hover:text-blue-600"
                      >
                        <PlatformIcon platform={a.platform as Platform} className="h-3.5 w-3.5" />@{a.username}
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </Card>
        <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:col-span-2">
          <KpiCard label="Saldo tersedia" value={formatIDR(wallet.balance)} hint={`Total dicairkan ${formatIDR(wallet.totalPaidOut)}`} icon={<Wallet className="h-4 w-4" />} tone="emerald" />
          <KpiCard
            label={TERMS.accrued}
            value={formatIDR(accrued.total)}
            hint={accrued.total > 0 ? `Dari ${accrued.byCampaign.length} kampanye bulanan` : "Tidak ada"}
            icon={<CalendarClock className="h-4 w-4" />}
            tone="violet"
            href={accrued.total > 0 ? "/admin/settlements" : undefined}
          />
        </div>
      </div>

      <PerformanceFilters basePath={basePath} params={searchParams} options={options} values={values} />
      <PerformanceKpis data={data} variant="clipper" />
      <div className="mt-5 space-y-5 sm:mt-6 sm:space-y-6">
        <PerformanceChartCard data={data} />
        <div className="grid gap-5 sm:gap-6 xl:grid-cols-2">
          <CampaignPerformanceTable data={data} basePath={basePath} params={searchParams} />
          <MonthlyHistoryTable rows={history} basePath={basePath} params={searchParams} />
        </div>
        <VideoPerformanceTable data={data} basePath={basePath} params={searchParams} variant="clipper" showAllTime />
      </div>
    </>
  );
}
