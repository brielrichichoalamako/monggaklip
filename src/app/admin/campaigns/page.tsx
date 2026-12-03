import Link from "next/link";
import { ImageIcon, Pencil, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ConfirmActionButton } from "@/components/ui/confirm-action";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { StatusBadge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { EmptyState } from "@/components/ui/empty-state";
import { SearchBox } from "@/components/ui/search-box";
import { FilterTabs, Pagination } from "@/components/ui/query-links";
import { PlatformIcon } from "@/components/ui/brand";
import { Table, TBody, Td, Th, THead, Tr } from "@/components/ui/table";
import { campaignThumbUrl } from "@/components/campaign/CampaignCard";
import { requireRole } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { formatIDR } from "@/lib/finance";
import { formatDate } from "@/lib/format";
import { parsePage, pickParam, searchQuery, type SearchParams } from "@/lib/pagination";
import { CAMPAIGN_STATUS_LABELS, CAMPAIGN_STATUSES, TERMS } from "@/lib/constants";
import { listCampaignsAdmin } from "@/services/campaigns";

export const metadata = { title: "Kampanye" };

export default async function AdminCampaignsPage({ searchParams }: { searchParams: SearchParams }) {
  await requireRole("ADMIN");
  const status = pickParam(searchParams, "status", CAMPAIGN_STATUSES);
  const q = searchQuery(searchParams);
  const [data, counts] = await Promise.all([
    listCampaignsAdmin({ status, q, page: parsePage(searchParams) }),
    prisma.campaign.groupBy({ by: ["status"], _count: { _all: true } }),
  ]);
  const countOf = (s?: string) =>
    s ? (counts.find((c) => c.status === s)?._count._all ?? 0) : counts.reduce((a, c) => a + c._count._all, 0);

  return (
    <>
      <PageHeader
        title="Kampanye"
        description="Buat kampanye, atur tarif per 1.000 views dan cara pembayaran, lalu pantau pemakaian budget."
        actions={
          <Button asChild>
            <Link href="/admin/campaigns/new">
              <Plus className="h-4 w-4" aria-hidden /> Kampanye baru
            </Link>
          </Button>
        }
      />

      <Card>
        <div className="flex flex-col gap-3 border-b border-slate-200 px-4 pt-2 sm:flex-row sm:items-end sm:justify-between">
          <FilterTabs
            basePath="/admin/campaigns"
            params={searchParams}
            value={status}
            options={[
              { value: undefined, label: "Semua", count: countOf() },
              ...CAMPAIGN_STATUSES.map((s) => ({ value: s, label: CAMPAIGN_STATUS_LABELS[s], count: countOf(s) })),
            ]}
          />
          <div className="pb-2">
            <SearchBox placeholder="Cari judul kampanye" />
          </div>
        </div>

        {data.items.length === 0 ? (
          <EmptyState
            title={q || status ? "Tidak ada kampanye yang cocok" : "Belum ada kampanye"}
            description="Kampanye berisi video sumber, budget, dan tarif per 1.000 views yang akan dikerjakan clipper."
            action={
              <Button asChild size="sm">
                <Link href="/admin/campaigns/new">Buat kampanye pertama</Link>
              </Button>
            }
          />
        ) : (
          <Table>
            <THead>
              <tr>
                <Th>Kampanye</Th>
                <Th>Status</Th>
                <Th className="w-56">Budget</Th>
                <Th>{TERMS.rate}</Th>
                <Th className="text-right">Setoran</Th>
                <Th>Dibuat</Th>
                <Th className="text-right">Aksi</Th>
              </tr>
            </THead>
            <TBody>
              {data.items.map((c) => (
                <Tr key={c.id}>
                  <Td>
                    <Link href={`/admin/campaigns/${c.id}`} className="flex items-center gap-3 font-medium text-slate-900 hover:text-blue-600">
                      <span className="flex h-10 w-14 shrink-0 items-center justify-center overflow-hidden rounded-tremor-small bg-slate-100">
                        {c.thumbnailKey ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={campaignThumbUrl(c)} alt="" className="h-full w-full object-cover" loading="lazy" />
                        ) : (
                          <ImageIcon className="h-4 w-4 text-slate-400" aria-hidden />
                        )}
                      </span>
                      <span className="line-clamp-2 max-w-xs">{c.title}</span>
                    </Link>
                  </Td>
                  <Td label="Status">
                    <div className="flex flex-col gap-1 max-md:items-end">
                      <StatusBadge kind="campaign" value={c.status} />
                      <StatusBadge kind="settlementMode" value={c.settlementMode} />
                    </div>
                  </Td>
                  <Td label="Budget" className="max-md:items-center">
                    {c.status === "DRAFT" && c.totalBudget === 0 ? (
                      <span className="text-tremor-label italic text-slate-400">Belum diatur</span>
                    ) : (
                      <>
                        <div className="tabular mb-1 flex justify-between text-tremor-label text-slate-500">
                          <span>{formatIDR(c.usedBudget)}</span>
                          <span>{Math.round(c.budgetRatio * 100)}%</span>
                        </div>
                        <Progress value={c.budgetRatio} />
                        <p className="tabular mt-1 text-tremor-label text-slate-400">dari {formatIDR(c.totalBudget)}</p>
                      </>
                    )}
                  </Td>
                  <Td label={TERMS.rateShort}>
                    <div className="flex flex-col gap-1 max-md:items-end">
                      {c.rates.some((r) => r.isEnabled) ? (
                        c.rates
                          .filter((r) => r.isEnabled)
                          .map((r) => (
                            <span key={r.platform} className="tabular inline-flex items-center gap-1.5 text-tremor-label text-slate-600">
                              <PlatformIcon platform={r.platform} className="h-3.5 w-3.5 text-slate-500" />
                              {formatIDR(r.cpmRate)}
                            </span>
                          ))
                      ) : (
                        <span className="text-tremor-label italic text-slate-400">Belum diatur</span>
                      )}
                    </div>
                  </Td>
                  <Td label="Setoran" className="tabular text-right">
                    <span className="font-medium text-slate-900">{c.submissionCount}</span>
                    {c.pendingCount > 0 ? (
                      <Link
                        href={`/admin/submissions?status=PENDING_REVIEW&campaignId=${c.id}`}
                        className="ml-2 rounded-full bg-amber-100 px-1.5 py-0.5 text-[11px] font-semibold text-amber-800 hover:bg-amber-200"
                      >
                        {c.pendingCount} baru
                      </Link>
                    ) : null}
                  </Td>
                  <Td label="Dibuat" className="whitespace-nowrap text-slate-500">{formatDate(c.createdAt)}</Td>
                  <Td>
                    <div className="flex items-center justify-end gap-0.5">
                      <Link
                        href={`/admin/campaigns/${c.id}/edit`}
                        title="Edit kampanye"
                        aria-label={`Edit ${c.title}`}
                        className="rounded-lg p-2.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 sm:p-1.5"
                      >
                        <Pencil className="h-4 w-4" aria-hidden />
                      </Link>
                      <ConfirmActionButton
                        compact
                        url={`/api/admin/campaigns/${c.id}`}
                        label={`Hapus ${c.title}`}
                        title="Hapus kampanye?"
                        description={`"${c.title}" akan dihapus permanen beserta tarifnya. Tindakan ini tidak bisa dibatalkan.`}
                        confirmLabel="Ya, hapus"
                        disabledReason={c.submissionCount > 0 ? "Sudah ada setoran. Selesaikan kampanye, jangan dihapus." : undefined}
                      />
                    </div>
                  </Td>
                </Tr>
              ))}
            </TBody>
          </Table>
        )}
        <Pagination basePath="/admin/campaigns" params={searchParams} page={data.page} pageCount={data.pageCount} total={data.total} />
      </Card>
    </>
  );
}
