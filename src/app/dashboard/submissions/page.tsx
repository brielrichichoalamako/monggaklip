import Link from "next/link";
import { ExternalLink } from "lucide-react";
import { WalletHistoryLinks } from "@/components/clipper/WalletHistoryLinks";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmActionButton } from "@/components/ui/confirm-action";
import { PageHeader } from "@/components/ui/page-header";
import { StatusBadge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { FilterTabs, Pagination } from "@/components/ui/query-links";
import { PlatformIcon } from "@/components/ui/brand";
import { Table, TBody, Td, Th, THead, Tr } from "@/components/ui/table";
import { requireRole } from "@/lib/auth/session";
import { formatIDR, formatInt, formatRatePerView } from "@/lib/finance";
import { formatDate, formatRelative, shortUrl } from "@/lib/format";
import { parsePage, pickParam, type SearchParams } from "@/lib/pagination";
import { PAID_SUBMISSION_STATUSES, SUBMISSION_STATUS_LABELS, SUBMISSION_STATUSES } from "@/lib/constants";
import { countSubmissionsByStatus, listSubmissionsClipper } from "@/services/submissions";

export const metadata = { title: "Setoran saya" };

export default async function ClipperSubmissionsPage({ searchParams }: { searchParams: SearchParams }) {
  const user = await requireRole("CLIPPER");
  const status = pickParam(searchParams, "status", SUBMISSION_STATUSES);
  const [data, counts] = await Promise.all([
    listSubmissionsClipper(user.id, { status, page: parsePage(searchParams) }),
    countSubmissionsByStatus({ clipperId: user.id }),
  ]);
  const total = Object.values(counts).reduce((a, b) => a + (b ?? 0), 0);

  return (
    <>
      <PageHeader
        title="Setoran saya"
        description="Status review, views terkini, dan pendapatan dari setiap video yang Anda setor. Total saldo, rekap tutup buku, dan pencairan ada di Dompet; tren ada di Performa."
        actions={<WalletHistoryLinks className="contents" />}
      />
      <Card>
        <div className="border-b border-slate-200 px-4 pt-2">
          <FilterTabs
            basePath="/dashboard/submissions"
            params={searchParams}
            value={status}
            options={[
              { value: undefined, label: "Semua", count: total },
              ...SUBMISSION_STATUSES.map((s) => ({ value: s, label: SUBMISSION_STATUS_LABELS[s], count: counts[s] ?? 0 })),
            ]}
          />
        </div>

        {data.items.length === 0 ? (
          <EmptyState
            title="Belum ada setoran"
            description="Pilih kampanye, unggah klip ke akun Anda, lalu setor link videonya."
            action={
              <Button asChild size="sm">
                <Link href="/dashboard/campaigns">Lihat kampanye</Link>
              </Button>
            }
          />
        ) : (
          <Table>
            <THead>
              <tr>
                <Th>Video</Th>
                <Th>Status</Th>
                <Th className="text-right">Views berjalan</Th>
                <Th className="text-right">Rate / view</Th>
                <Th className="text-right">Menunggu tutup buku</Th>
                <Th className="text-right">Sudah masuk saldo</Th>
                <Th>Disetor</Th>
                <Th className="text-right">Aksi</Th>
              </tr>
            </THead>
            <TBody>
              {data.items.map((s) => {
                const isPaid = (PAID_SUBMISSION_STATUSES as readonly string[]).includes(s.status);
                const belowThreshold = s.status === "APPROVED" && s.currentViews < s.campaign.minViewsThreshold;
                const campaignOpen = s.campaign.status === "ACTIVE" && (!s.campaign.endDate || s.campaign.endDate.getTime() > Date.now());
                return (
                  <Tr key={s.id}>
                    <Td>
                      <div className="flex items-start gap-2.5">
                        <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-tremor-small bg-slate-100 text-slate-600">
                          <PlatformIcon platform={s.platform} className="h-3.5 w-3.5" />
                        </span>
                        <div className="min-w-0">
                          <a href={s.videoUrl} target="_blank" rel="noopener noreferrer" className="inline-flex max-w-[260px] items-center gap-1 font-medium text-slate-900 hover:text-blue-600">
                            <span className="truncate">{shortUrl(s.videoUrl, 36)}</span>
                            <ExternalLink className="h-3 w-3 shrink-0" aria-hidden />
                          </a>
                          {campaignOpen ? (
                            <Link href={`/dashboard/campaigns/${s.campaign.id}`} className="block max-w-[260px] truncate text-tremor-label text-slate-500 hover:text-blue-600">
                              {s.campaign.title} · @{s.socialAccount.username}
                            </Link>
                          ) : (
                            <span className="block max-w-[260px] truncate text-tremor-label text-slate-500">
                              {s.campaign.title} · @{s.socialAccount.username}
                            </span>
                          )}
                        </div>
                      </div>
                    </Td>
                    <Td label="Status">
                      <StatusBadge kind="submission" value={s.status} />
                      {s.rejectionReason ? <p className="mt-1 max-w-[220px] text-tremor-label text-red-600">{s.rejectionReason}</p> : null}
                      {belowThreshold ? (
                        <p className="mt-1 text-tremor-label text-slate-500">Butuh {formatInt(s.campaign.minViewsThreshold)} views agar dibayar</p>
                      ) : null}
                    </Td>
                    <Td label="Views" className="tabular text-right font-medium text-slate-900">
                      {s.status === "PENDING_REVIEW" && s.previewViews === null ? (
                        <p className="font-normal text-slate-400">Belum ada data</p>
                      ) : (
                        formatInt(s.status === "PENDING_REVIEW" ? (s.previewViews ?? 0) : s.currentViews)
                      )}
                      {s.status === "PENDING_REVIEW" && s.previewViews !== null ? <p className="text-tremor-label font-normal text-slate-400">saat disetor</p> : null}
                      {s.pendingReading ? (
                        <p className="text-tremor-label font-normal text-amber-700">
                          {formatInt(s.pendingReading.latestViews)} views menunggu verifikasi
                        </p>
                      ) : s.status === "APPROVED" && s.lastScrapedAt === null && s.previewViews !== null && s.currentViews === 0 ? (
                        <p className="text-tremor-label font-normal text-slate-400">saat disetor {formatInt(s.previewViews)}, belum dihitung</p>
                      ) : null}
                      {s.lastScrapedAt ? <p className="text-tremor-label font-normal text-slate-400">{formatRelative(s.lastScrapedAt)}</p> : null}
                    </Td>
                    <Td label="Rate / view" className="tabular text-right text-slate-900">
                      {s.cpmRate !== null ? (
                        <>
                          <span className="font-medium">{formatRatePerView(s.cpmRate)}</span>
                          <p className="text-tremor-label font-normal text-slate-400">{formatIDR(s.cpmRate)} / 1.000 views</p>
                        </>
                      ) : (
                        <span className="font-normal text-slate-400">—</span>
                      )}
                    </Td>
                    <Td label="Menunggu tutup buku" className="tabular text-right font-semibold text-violet-700">
                      {s.status === "PENDING_REVIEW" && s.previewEarnings !== null ? (
                        <>
                          <span className="font-medium text-slate-700">{formatIDR(s.previewEarnings)}</span>
                          <p className="text-tremor-label font-normal text-slate-400">perkiraan, setelah disetujui</p>
                        </>
                      ) : isPaid ? (
                        formatIDR(s.unsettledEarnings)
                      ) : (
                        <span className="font-normal text-slate-400">—</span>
                      )}
                      {s.pendingReading ? (
                        <p className="text-tremor-label font-normal text-amber-700">+{formatIDR(s.pendingReading.estimatedEarnings)} menunggu verifikasi</p>
                      ) : null}
                    </Td>
                    <Td label="Sudah masuk saldo" className="tabular text-right font-semibold text-emerald-700">
                      {isPaid ? formatIDR(s.settledEarnings) : <span className="font-normal text-slate-400">—</span>}
                    </Td>
                    <Td label="Disetor" className="whitespace-nowrap text-slate-500">{formatDate(s.createdAt)}</Td>
                    <Td className="text-right">
                      {s.status === "PENDING_REVIEW" ? (
                        <ConfirmActionButton
                          url={`/api/clipper/submissions/${s.id}`}
                          label="Tarik"
                          icon="undo"
                          title="Tarik setoran ini?"
                          description="Setoran dihapus dan tidak akan direview. Anda bisa menyetor ulang link yang benar kapan saja."
                          confirmLabel="Ya, tarik setoran"
                        />
                      ) : (
                        <span className="text-tremor-label text-slate-300 max-md:hidden">-</span>
                      )}
                    </Td>
                  </Tr>
                );
              })}
            </TBody>
          </Table>
        )}
        <Pagination basePath="/dashboard/submissions" params={searchParams} page={data.page} pageCount={data.pageCount} total={data.total} />
      </Card>
    </>
  );
}
