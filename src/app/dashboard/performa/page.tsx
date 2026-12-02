import { PageHeader } from "@/components/ui/page-header";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { WalletHistoryLinks } from "@/components/clipper/WalletHistoryLinks";
import {
  CampaignPerformanceTable,
  PerformanceChartCard,
  PerformanceFilters,
  PerformanceKpis,
  VideoPerformanceTable,
  parsePerformanceParams,
} from "@/components/analytics/PerformanceView";
import { requireRole } from "@/lib/auth/session";
import type { SearchParams } from "@/lib/pagination";
import { getPerformance, getPerformanceFilterOptions } from "@/services/analytics";

export const metadata = { title: "Performa" };

export default async function ClipperPerformancePage({ searchParams }: { searchParams: SearchParams }) {
  const user = await requireRole("CLIPPER");
  const values = parsePerformanceParams(searchParams);
  const filter = { clipperId: user.id, campaignId: values.campaignId, submissionId: values.submissionId };

  const [data, options] = await Promise.all([
    getPerformance({ ...filter, range: values.range, from: values.from, to: values.to, videoPage: values.videoPage, campaignPage: values.campaignPage }),
    getPerformanceFilterOptions({ clipperId: user.id, campaignId: values.campaignId }),
  ]);

  return (
    <>
      <PageHeader
        title="Performa"
        description="Tren views dan pendapatan dari semua video Anda, per kampanye, atau per video. Status setoran ada di Setoran saya; saldo dan pencairan ada di Dompet."
      />
      <PerformanceFilters basePath="/dashboard/performa" params={searchParams} options={options} values={values} />
      <PerformanceKpis data={data} variant="clipper" />
      <div className="mt-4 space-y-4 sm:mt-6 sm:space-y-6">
        <PerformanceChartCard data={data} />
        <div className="grid gap-4 sm:gap-6 xl:grid-cols-2">
          <CampaignPerformanceTable data={data} basePath="/dashboard/performa" params={searchParams} />
          <Card className="h-fit">
            <CardHeader title="Riwayat tutup buku dan pencairan" description="Rekap bulanan per kampanye dan status transfer ada di Dompet." />
            <CardBody className="p-3.5 sm:p-5">
              <WalletHistoryLinks className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:items-center" />
            </CardBody>
          </Card>
        </div>
        <VideoPerformanceTable data={data} basePath="/dashboard/performa" params={searchParams} variant="clipper" />
      </div>
    </>
  );
}
