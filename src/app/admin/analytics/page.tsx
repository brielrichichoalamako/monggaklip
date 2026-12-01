import { PageHeader } from "@/components/ui/page-header";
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
import type { SearchParams } from "@/lib/pagination";
import { getMonthlyHistory, getPerformance, getPerformanceFilterOptions } from "@/services/analytics";

export const metadata = { title: "Analitik" };

export default async function AdminAnalyticsPage({ searchParams }: { searchParams: SearchParams }) {
  await requireRole("ADMIN");
  const values = parsePerformanceParams(searchParams);
  const filter = { clipperId: values.clipperId, campaignId: values.campaignId, submissionId: values.submissionId };

  const [data, history, options] = await Promise.all([
    getPerformance({ ...filter, range: values.range, videoPage: values.videoPage }),
    getMonthlyHistory(filter),
    getPerformanceFilterOptions({ clipperId: values.clipperId, campaignId: values.campaignId, includeClippers: true }),
  ]);

  return (
    <>
      <PageHeader title="Analitik" description="Views dan pendapatan dari semua video dan kampanye. Saring per clipper, per kampanye, atau per video." />
      <PerformanceFilters basePath="/admin/analytics" params={searchParams} options={options} values={values} showClipper />
      <PerformanceKpis data={data} variant="admin" />
      <div className="mt-5 space-y-5 sm:mt-6 sm:space-y-6">
        <PerformanceChartCard data={data} />
        <div className="grid gap-5 sm:gap-6 xl:grid-cols-2">
          <CampaignPerformanceTable data={data} basePath="/admin/analytics" params={searchParams} />
          <MonthlyHistoryTable rows={history} />
        </div>
        <VideoPerformanceTable data={data} basePath="/admin/analytics" params={searchParams} variant="admin" />
      </div>
    </>
  );
}
