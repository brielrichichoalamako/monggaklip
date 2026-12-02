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
import { windowFromParams } from "@/lib/analytics-window";
import type { SearchParams } from "@/lib/pagination";
import { getMonthlyHistory, getPerformance, getPerformanceFilterOptions } from "@/services/analytics";

export const metadata = { title: "Analitik performa" };

export default async function AdminAnalyticsPerformancePage({ searchParams }: { searchParams: SearchParams }) {
  await requireRole("ADMIN");
  const values = parsePerformanceParams(searchParams);
  const window = windowFromParams(searchParams);
  const filter = {
    clipperId: values.clipperId,
    campaignId: values.campaignId,
    submissionId: values.submissionId,
    platform: values.platform,
    range: values.range,
    from: values.from,
    to: values.to,
  };

  const [data, history, options] = await Promise.all([
    getPerformance({ ...filter, videoPage: values.videoPage, campaignPage: values.campaignPage }),
    getMonthlyHistory(filter, window),
    getPerformanceFilterOptions({ clipperId: values.clipperId, campaignId: values.campaignId, includeClippers: true }),
  ]);

  return (
    <>
      <PerformanceFilters basePath="/admin/analytics/performa" params={searchParams} options={options} values={values} showClipper showPlatform />
      <PerformanceKpis data={data} variant="admin" />
      <div className="mt-4 space-y-4 sm:mt-6 sm:space-y-6">
        <PerformanceChartCard data={data} />
        <div className="grid gap-4 sm:gap-6 xl:grid-cols-2">
          <CampaignPerformanceTable data={data} basePath="/admin/analytics/performa" params={searchParams} />
          <MonthlyHistoryTable rows={history} basePath="/admin/analytics/performa" params={searchParams} />
        </div>
        <VideoPerformanceTable data={data} basePath="/admin/analytics/performa" params={searchParams} variant="admin" />
      </div>
    </>
  );
}
