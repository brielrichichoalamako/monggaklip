import Link from "next/link";
import { ExternalLink, TriangleAlert, X } from "lucide-react";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { StatusBadge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { SearchBox } from "@/components/ui/search-box";
import { FilterTabs, Pagination, buildHref } from "@/components/ui/query-links";
import { PlatformIcon } from "@/components/ui/brand";
import { Table, TBody, Td, Th, THead, Tr } from "@/components/ui/table";
import { RevokeSubmissionButton, SubmissionReviewActions } from "@/components/admin/SubmissionActions";
import { ManualViewsCell } from "@/components/admin/ManualViewsCell";
import { manualViewsReasonFor } from "@/services/viewSource";
import { requireRole } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { formatIDR, formatInt } from "@/lib/finance";
import { formatRelative, shortUrl } from "@/lib/format";
import { firstParam, parsePage, pickParam, searchQuery, type SearchParams } from "@/lib/pagination";
import { PLATFORM_LABELS, READING_FLAG_INFO, SUBMISSION_STATUS_LABELS, SUBMISSION_STATUSES, type Platform } from "@/lib/constants";
import { countSubmissionsByStatus, listSubmissionsAdmin } from "@/services/submissions";

export const metadata = { title: "Review setoran" };

export default async function AdminSubmissionsPage({ searchParams }: { searchParams: SearchParams }) {
  await requireRole("ADMIN");
  const status = pickParam(searchParams, "status", SUBMISSION_STATUSES) ?? (firstParam(searchParams, "status") === "ALL" ? undefined : "PENDING_REVIEW");
  const campaignId = firstParam(searchParams, "campaignId");
  const q = searchQuery(searchParams);

  const [data, counts, campaign] = await Promise.all([
    listSubmissionsAdmin({
      status,
      campaignId,
      q,
      page: parsePage(searchParams),
      orderBy: status === "PENDING_REVIEW" ? "oldest" : "newest",
    }),
    countSubmissionsByStatus(campaignId ? { campaignId } : {}),
    campaignId ? prisma.campaign.findUnique({ where: { id: campaignId }, select: { title: true } }) : null,
  ]);
  const total = Object.values(counts).reduce((a, b) => a + (b ?? 0), 0);
  const manualReasons = await manualViewsReasonFor(data.items.filter((s) => s.status === "APPROVED"));

  return (
    <>
      <PageHeader
        title="Review setoran"
        description="Cek setiap video: dari bahan kampanye, diunggah akun yang terverifikasi, dan sesuai aturan. Saat disetujui, views yang terbaca langsung dihitung, jadi tidak perlu diverifikasi lagi."
      />

      {campaign ? (
        <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 py-1 pl-3 pr-1 text-tremor-label text-blue-800">
          Kampanye: <strong className="font-medium">{campaign.title}</strong>
          <Link href={buildHref("/admin/submissions", searchParams, { campaignId: undefined, page: undefined })} className="rounded-full p-1 hover:bg-blue-100" aria-label="Hapus filter kampanye">
            <X className="h-3.5 w-3.5" />
          </Link>
        </div>
      ) : null}

      <Card>
        <div className="flex flex-col gap-3 border-b border-slate-200 px-4 pt-2 sm:flex-row sm:items-end sm:justify-between">
          <FilterTabs
            basePath="/admin/submissions"
            params={searchParams}
            value={status ?? "ALL"}
            options={[
              ...SUBMISSION_STATUSES.map((s) => ({ value: s, label: SUBMISSION_STATUS_LABELS[s], count: counts[s] ?? 0 })),
              { value: "ALL", label: "Semua", count: total },
            ]}
          />
          <div className="pb-2">
            <SearchBox placeholder="Cari link, clipper, username" />
          </div>
        </div>

        {data.items.length === 0 ? (
          <EmptyState
            title={status === "PENDING_REVIEW" ? "Semua setoran sudah direview" : "Tidak ada setoran"}
            description={status === "PENDING_REVIEW" ? "Setoran baru dari clipper akan muncul di sini." : undefined}
          />
        ) : (
          <Table>
            <THead>
              <tr>
                <Th>Video</Th>
                <Th>Clipper</Th>
                <Th>Status</Th>
                <Th className="text-right">Views</Th>
                <Th className="text-right">Pendapatan</Th>
                <Th className="text-right">Aksi</Th>
              </tr>
            </THead>
            <TBody>
              {data.items.map((s) => (
                <Tr key={s.id}>
                  <Td>
                    <div className="flex items-start gap-2.5">
                      <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-tremor-small bg-slate-100 text-slate-600" title={PLATFORM_LABELS[s.platform as Platform]}>
                        <PlatformIcon platform={s.platform} className="h-3.5 w-3.5" />
                      </span>
                      <div className="min-w-0">
                        <a href={s.videoUrl} target="_blank" rel="noopener noreferrer" className="inline-flex max-w-[240px] items-center gap-1 truncate font-medium text-slate-900 hover:text-blue-600">
                          <span className="truncate">{shortUrl(s.videoUrl, 34)}</span>
                          <ExternalLink className="h-3 w-3 shrink-0" aria-hidden />
                        </a>
                        <Link href={`/admin/campaigns/${s.campaign.id}`} className="block max-w-[240px] truncate text-tremor-label text-slate-500 hover:text-blue-600">
                          {s.campaign.title}
                        </Link>
                      </div>
                    </div>
                  </Td>
                  <Td label="Clipper">
                    <p className="font-medium text-slate-900">{s.clipper.name}</p>
                    <a href={s.socialAccount.profileUrl} target="_blank" rel="noopener noreferrer" className="text-tremor-label text-slate-500 hover:text-blue-600">
                      @{s.socialAccount.username}
                    </a>
                    <p className="text-tremor-label text-slate-400">{formatRelative(s.createdAt)}</p>
                  </Td>
                  <Td label="Status">
                    <StatusBadge kind="submission" value={s.status} />
                    {s.rejectionReason ? <p className="mt-1 max-w-[200px] text-tremor-label text-slate-500">{s.rejectionReason}</p> : null}
                  </Td>
                  <Td label="Views" className="tabular text-right">
                    {s.status === "PENDING_REVIEW" && s.previewViews !== null ? (
                      <>
                        {formatInt(s.previewViews)}
                        <p className="text-tremor-label font-normal text-slate-400">saat disetor</p>
                      </>
                    ) : s.status === "PENDING_REVIEW" ? (
                      <span className="font-normal text-slate-400">Belum ada data</span>
                    ) : s.status === "APPROVED" && s.lastScrapedAt === null && s.previewViews !== null && s.currentViews === 0 ? (
                      <>
                        {formatInt(s.previewViews)}
                        <p className="text-tremor-label font-normal text-slate-400">saat disetor, belum dihitung</p>
                      </>
                    ) : (
                      formatInt(s.currentViews)
                    )}
                  </Td>
                  <Td label="Pendapatan" className="tabular text-right font-medium text-slate-900">
                    {s.status === "PENDING_REVIEW" && s.previewEarnings !== null ? (
                      <>
                        {formatIDR(s.previewEarnings)}
                        <p className="text-tremor-label font-normal text-slate-400">dicatat saat disetujui</p>
                        {s.previewFlags
                          .filter((f) => READING_FLAG_INFO[f].level === "warn")
                          .map((f) => (
                            <p key={f} className="mt-0.5 inline-flex items-center gap-1 text-tremor-label font-normal text-amber-700" title={READING_FLAG_INFO[f].hint}>
                              <TriangleAlert className="h-3 w-3" aria-hidden /> {READING_FLAG_INFO[f].label}
                            </p>
                          ))}
                      </>
                    ) : s.status === "PENDING_REVIEW" ? (
                      <span className="font-normal text-slate-400">—</span>
                    ) : (
                      formatIDR(Number(s.totalEarned))
                    )}
                    {s.rateInfo ? (
                      <div className="mt-1 border-t border-slate-100 pt-1 text-tremor-label font-normal text-slate-500">
                        <p className="font-medium text-slate-600">{formatIDR(s.rateInfo.cpmRate)} / 1.000 views</p>
                        <p>
                          {s.rateInfo.minViews > 0 ? `min. ${formatInt(s.rateInfo.minViews)} views` : "tanpa minimum"}
                          {s.rateInfo.maxEarn !== null ? ` · maks ${formatIDR(s.rateInfo.maxEarn)}` : ""}
                          {s.rateInfo.maxViews !== null ? ` · maks ${formatInt(s.rateInfo.maxViews)} views` : ""}
                        </p>
                      </div>
                    ) : null}
                  </Td>
                  <Td className="text-right">
                    {s.status === "PENDING_REVIEW" ? (
                      <SubmissionReviewActions submissionId={s.id} />
                    ) : s.status === "APPROVED" ? (
                      <div className="flex flex-wrap items-center justify-end gap-1.5">
                        <ManualViewsCell submissionId={s.id} currentViews={s.currentViews} reason={manualReasons.get(s.id)} />
                        <RevokeSubmissionButton submissionId={s.id} unsettledViews={s.unsettledViews} unsettledEarnings={s.unsettledEarnings} />
                      </div>
                    ) : s.status === "CUTOFF_REACHED" && s.unsettledEarnings > 0 ? (
                      <RevokeSubmissionButton submissionId={s.id} unsettledViews={s.unsettledViews} unsettledEarnings={s.unsettledEarnings} />
                    ) : (
                      <span className="text-tremor-label text-slate-400">-</span>
                    )}
                  </Td>
                </Tr>
              ))}
            </TBody>
          </Table>
        )}
        <Pagination basePath="/admin/submissions" params={searchParams} page={data.page} pageCount={data.pageCount} total={data.total} />
      </Card>
    </>
  );
}
