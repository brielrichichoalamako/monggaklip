import Link from "next/link";
import { ChevronDown, ExternalLink } from "lucide-react";
import { PlatformIcon } from "@/components/ui/brand";
import { Table, TBody, Td, Th, THead, Tr } from "@/components/ui/table";
import { ManualViewsCell } from "@/components/admin/ManualViewsCell";
import { formatIDR, formatInt, formatRatePerView } from "@/lib/finance";
import { formatRelative, shortUrl } from "@/lib/format";
import type { ManualViewsReason } from "@/lib/constants";
import type { MonitoredClipper } from "@/services/submissions";

/** Kolom baris clipper (md ke atas). Dipakai bersama oleh judul kolom dan baris agar sejajar. */
const GRID = "md:grid md:grid-cols-[minmax(0,2.2fr)_64px_minmax(0,1fr)_minmax(0,1.3fr)_minmax(0,1.3fr)_minmax(0,1fr)_20px] md:items-center md:gap-4";

function Money({ unsettled, waiting }: { unsettled: number; waiting: number }) {
  return (
    <>
      <span className="font-medium text-violet-700">{formatIDR(unsettled)}</span>
      {waiting > 0 ? <p className="text-tremor-label font-normal text-amber-700">+{formatIDR(waiting)} menunggu ditinjau</p> : null}
    </>
  );
}

/**
 * Video yang dipantau, dikelompokkan per clipper. Baris clipper merangkum jumlah video, views berjalan,
 * dan pendapatan (menunggu tutup buku / sudah masuk saldo); dibuka untuk melihat tiap video beserta tarifnya.
 */
export function MonitoredClippers({ clippers, manualReasons }: { clippers: MonitoredClipper[]; manualReasons: Map<string, ManualViewsReason> }) {
  return (
    <div>
      <div className={`${GRID} hidden border-b border-slate-100 bg-slate-50/80 px-4 py-3 text-xs font-medium text-slate-500 sm:px-5`}>
        <span>Clipper</span>
        <span className="text-right">Video</span>
        <span className="text-right">Views berjalan</span>
        <span className="text-right">Menunggu tutup buku</span>
        <span className="text-right">Sudah masuk saldo</span>
        <span>Diperbarui</span>
        <span />
      </div>

      <div className="divide-y divide-slate-100">
        {clippers.map((c) => (
          <details key={c.clipperId} className="group [&_summary::-webkit-details-marker]:hidden">
            <summary className={`${GRID} flex cursor-pointer list-none flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3.5 transition-colors hover:bg-slate-50/70 sm:px-5`}>
              <span className="min-w-0 max-md:flex-1">
                <span className="block truncate font-medium text-slate-900">{c.name}</span>
                <span className="block truncate text-tremor-label text-slate-500">{c.email}</span>
              </span>
              <span className="tabular text-right text-slate-900 max-md:hidden">{formatInt(c.totals.videoCount)}</span>
              <span className="tabular text-right font-medium text-slate-900 max-md:hidden">{formatInt(c.totals.views)}</span>
              <span className="tabular text-right max-md:hidden">
                <Money unsettled={c.totals.unsettledEarnings} waiting={c.totals.waitingEarnings} />
              </span>
              <span className="tabular text-right font-medium text-emerald-700 max-md:hidden">{formatIDR(c.totals.settledEarnings)}</span>
              <span className="whitespace-nowrap text-slate-500 max-md:hidden">
                {c.totals.lastScrapedAt ? formatRelative(c.totals.lastScrapedAt) : "Belum pernah"}
              </span>
              <ChevronDown className="h-4 w-4 shrink-0 text-slate-400 transition group-open:rotate-180" aria-hidden />

              {/* Ringkasan HP */}
              <span className="tabular flex w-full flex-wrap gap-x-4 gap-y-0.5 text-tremor-label text-slate-500 md:hidden">
                <span>{formatInt(c.totals.videoCount)} video</span>
                <span>{formatInt(c.totals.views)} views</span>
                <span className="text-violet-700">{formatIDR(c.totals.unsettledEarnings)} menunggu tutup buku</span>
                <span className="text-emerald-700">{formatIDR(c.totals.settledEarnings)} masuk saldo</span>
              </span>
            </summary>

            <div className="border-t border-slate-100 bg-slate-50/40">
              <Table>
                <THead>
                  <tr>
                    <Th>Video</Th>
                    <Th className="text-right">Views</Th>
                    <Th className="text-right">Rate / view</Th>
                    <Th className="text-right">Menunggu tutup buku</Th>
                    <Th className="text-right">Sudah masuk saldo</Th>
                    <Th>Diperbarui</Th>
                    <Th className="text-right">Aksi</Th>
                  </tr>
                </THead>
                <TBody>
                  {c.videos.map((v) => (
                    <Tr key={v.id}>
                      <Td>
                        <div className="flex items-center gap-2">
                          <PlatformIcon platform={v.platform} className="text-slate-500" />
                          <a
                            href={v.videoUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex max-w-[220px] items-center gap-1 truncate font-medium text-slate-900 hover:text-blue-600"
                          >
                            <span className="truncate">{shortUrl(v.videoUrl, 30)}</span>
                            <ExternalLink className="h-3 w-3 shrink-0" aria-hidden />
                          </a>
                        </div>
                        <Link href={`/admin/campaigns/${v.campaign.id}`} className="block max-w-[240px] truncate text-tremor-label text-slate-500 hover:text-blue-600">
                          {v.campaign.title} · @{v.username}
                        </Link>
                      </Td>
                      <Td label="Views" className="tabular text-right font-medium text-slate-900">
                        {formatInt(v.currentViews)}
                        <p className="text-tremor-label font-normal text-slate-400">{formatInt(v.paidViews)} terbayar</p>
                        {v.waiting ? (
                          <p className="text-tremor-label font-normal text-amber-700">{formatInt(v.waiting.latestViews)} menunggu ditinjau</p>
                        ) : null}
                      </Td>
                      <Td label="Rate / view" className="tabular text-right text-slate-900">
                        {v.cpmRate !== null ? (
                          <>
                            <span className="font-medium">{formatRatePerView(v.cpmRate)}</span>
                            <p className="text-tremor-label font-normal text-slate-400">{formatIDR(v.cpmRate)} / 1.000 views</p>
                          </>
                        ) : (
                          <span className="font-normal text-slate-400">—</span>
                        )}
                      </Td>
                      <Td label="Menunggu tutup buku" className="tabular text-right">
                        <Money unsettled={v.unsettledEarnings} waiting={v.waiting?.estimatedEarnings ?? 0} />
                      </Td>
                      <Td label="Sudah masuk saldo" className="tabular text-right font-medium text-emerald-700">
                        {formatIDR(v.settledEarnings)}
                      </Td>
                      <Td label="Diperbarui" className="whitespace-nowrap text-slate-500">
                        {v.lastScrapedAt ? formatRelative(v.lastScrapedAt) : "Belum pernah"}
                      </Td>
                      <Td className="text-right">
                        <ManualViewsCell submissionId={v.id} currentViews={v.currentViews} reason={manualReasons.get(v.id)} />
                      </Td>
                    </Tr>
                  ))}
                </TBody>
              </Table>
            </div>
          </details>
        ))}
      </div>
    </div>
  );
}
