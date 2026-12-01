import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { SearchBox } from "@/components/ui/search-box";
import { FilterTabs, Pagination } from "@/components/ui/query-links";
import { LogFilters } from "@/components/admin/LogFilters";
import { ScrapeLogList } from "@/components/admin/ScrapeLogList";
import { requireRole } from "@/lib/auth/session";
import { formatInt } from "@/lib/finance";
import { parsePage, searchQuery, type SearchParams } from "@/lib/pagination";
import { PLATFORMS, TERMS, type Platform } from "@/lib/constants";
import { LOG_CODES } from "@/lib/scrapeLogInfo";
import { countScrapeLogsByResult, listScrapeLogs, LOG_RANGES, type LogFilters as Filters, type LogRange } from "@/services/scrapeLogs";

export const metadata = { title: "Riwayat pengecekan views" };

function pick(searchParams: SearchParams, key: string): string | undefined {
  const v = searchParams[key];
  const s = Array.isArray(v) ? v[0] : v;
  return s ? s : undefined;
}

export default async function ScrapeLogsPage({ searchParams }: { searchParams: SearchParams }) {
  await requireRole("ADMIN");

  const result = pick(searchParams, "result");
  const platform = pick(searchParams, "platform");
  const code = pick(searchParams, "code");
  const range = pick(searchParams, "range");

  const filters: Filters = {
    result: result === "ok" || result === "fail" ? result : undefined,
    platform: PLATFORMS.includes(platform as Platform) ? (platform as Platform) : undefined,
    code: code && (LOG_CODES as readonly string[]).includes(code) ? code : undefined,
    range: LOG_RANGES.includes(range as LogRange) ? (range as LogRange) : undefined,
    q: searchQuery(searchParams),
  };

  const [data, counts] = await Promise.all([listScrapeLogs(filters, parsePage(searchParams)), countScrapeLogsByResult(filters)]);

  return (
    <>
      <PageHeader
        title={TERMS.autoCheckLog}
        description="Semua pengecekan views otomatis beserta penyebab dan saran perbaikan jika gagal. Klik Detail pada baris untuk melihat rekomendasi."
        actions={
          <Link href="/admin/views" className="inline-flex items-center gap-1.5 text-tremor-default font-medium text-blue-600 hover:text-blue-700">
            <ArrowLeft className="h-4 w-4" aria-hidden /> Kembali ke Verifikasi views
          </Link>
        }
      />

      <Card>
        <div className="border-b border-slate-200 px-4 pt-2 sm:px-5">
          <FilterTabs
            basePath="/admin/views/logs"
            params={searchParams}
            param="result"
            value={filters.result}
            options={[
              { value: undefined, label: "Semua", count: counts.ok + counts.fail },
              { value: "fail", label: "Gagal", count: counts.fail },
              { value: "ok", label: "Berhasil", count: counts.ok },
            ]}
          />
        </div>
        <div className="flex flex-col gap-2 border-b border-slate-100 px-4 py-3 sm:flex-row sm:flex-wrap sm:items-center sm:px-5">
          <LogFilters />
          <div className="sm:ml-auto">
            <SearchBox placeholder="Cari link, clipper, atau pesan" />
          </div>
        </div>
        {data.items.length === 0 ? (
          <EmptyState title="Tidak ada log" description="Coba ubah filter atau kata kunci pencarian." className="py-10" />
        ) : (
          <ScrapeLogList logs={data.items} />
        )}
        <Pagination basePath="/admin/views/logs" params={searchParams} page={data.page} pageCount={data.pageCount} total={data.total} />
      </Card>
      <p className="mt-3 text-tremor-label text-slate-500">{formatInt(data.total)} log cocok dengan filter.</p>
    </>
  );
}
