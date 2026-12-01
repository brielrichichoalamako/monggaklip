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

export const metadata = { title: "Performa" };

export default async function ClipperPerformancePage({ searchParams }: { searchParams: SearchParams }) {
  const user = await requireRole("CLIPPER");
  const values = parsePerformanceParams(searchParams);
  const filter = { clipperId: user.id, campaignId: values.campaignId, submissionId: values.submissionId };

  const [data, history, options] = await Promise.all([
    getPerformance({ ...filter, range: values.range, videoPage: values.videoPage }),
    getMonthlyHistory(filter),
    getPerformanceFilterOptions({ clipperId: user.id, campaignId: values.campaignId }),
  ]);

  return (
    <>
      <PageHeader title="Performa" description="Lihat views dan pendapatan dari semua video Anda, per kampanye, atau per video." />
      <PerformanceFilters basePath="/dashboard/performa" params={searchParams} options={options} values={values} />
      <PerformanceKpis data={data} variant="clipper" />
      <div className="mt-5 space-y-5 sm:mt-6 sm:space-y-6">
        <PerformanceChartCard data={data} />
        <div className="grid gap-5 sm:gap-6 xl:grid-cols-2">
          <CampaignPerformanceTable data={data} basePath="/dashboard/performa" params={searchParams} />
          <MonthlyHistoryTable rows={history} />
        </div>
        <VideoPerformanceTable data={data} basePath="/dashboard/performa" params={searchParams} variant="clipper" />
      </div>
    </>
  );
}
