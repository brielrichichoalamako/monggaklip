import { FileImage } from "lucide-react";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { KpiCard } from "@/components/ui/kpi-card";
import { StatusBadge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { SearchBox } from "@/components/ui/search-box";
import { FilterTabs, Pagination } from "@/components/ui/query-links";
import { Table, TBody, Td, Th, THead, Tr } from "@/components/ui/table";
import { PayoutReviewActions } from "@/components/admin/PayoutReviewDialog";
import { requireRole } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { formatIDR } from "@/lib/finance";
import { formatDateTime, formatRelative } from "@/lib/format";
import { firstParam, parsePage, pickParam, searchQuery, type SearchParams } from "@/lib/pagination";
import { PAYOUT_STATUS_LABELS, PAYOUT_STATUSES } from "@/lib/constants";
import { listPayoutsAdmin, parseBankSnapshot } from "@/services/wallet";

export const metadata = { title: "Pencairan dana" };

export default async function AdminPayoutsPage({ searchParams }: { searchParams: SearchParams }) {
  await requireRole("ADMIN");
  const status = pickParam(searchParams, "status", PAYOUT_STATUSES) ?? (firstParam(searchParams, "status") === "ALL" ? undefined : "PENDING");
  const [data, groups] = await Promise.all([
    listPayoutsAdmin({ status, q: searchQuery(searchParams), page: parsePage(searchParams) }),
    prisma.payoutRequest.groupBy({ by: ["status"], _count: { _all: true }, _sum: { netTransferAmount: true } }),
  ]);
  const g = (s: string) => groups.find((x) => x.status === s);

  return (
    <>
      <PageHeader title="Pencairan dana" description="Setujui penarikan saldo clipper: transfer manual, lalu unggah bukti transfer." />

      <div className="mb-5 grid gap-3 sm:mb-6 sm:grid-cols-3 sm:gap-4">
        <KpiCard label="Menunggu transfer" value={formatIDR(Number(g("PENDING")?._sum.netTransferAmount ?? 0))} hint={`${g("PENDING")?._count._all ?? 0} permintaan`} tone="amber" />
        <KpiCard label="Sudah dicairkan" value={formatIDR(Number(g("APPROVED_PAID")?._sum.netTransferAmount ?? 0))} hint={`${g("APPROVED_PAID")?._count._all ?? 0} transfer`} tone="emerald" />
        <KpiCard label="Ditolak" value={String(g("REJECTED")?._count._all ?? 0)} hint="Saldo dikembalikan ke clipper" tone="slate" />
      </div>

      <Card>
        <div className="flex flex-col gap-3 border-b border-slate-200 px-4 pt-2 sm:flex-row sm:items-end sm:justify-between">
          <FilterTabs
            basePath="/admin/payouts"
            params={searchParams}
            value={status ?? "ALL"}
            options={[
              ...PAYOUT_STATUSES.map((s) => ({ value: s, label: PAYOUT_STATUS_LABELS[s], count: g(s)?._count._all ?? 0 })),
              { value: "ALL", label: "Semua" },
            ]}
          />
          <div className="pb-2">
            <SearchBox placeholder="Cari nama atau email" />
          </div>
        </div>

        {data.items.length === 0 ? (
          <EmptyState title={status === "PENDING" ? "Tidak ada penarikan yang menunggu" : "Tidak ada data"} />
        ) : (
          <Table>
            <THead>
              <tr>
                <Th>Clipper</Th>
                <Th>Rekening tujuan</Th>
                <Th className="text-right">Diminta</Th>
                <Th className="text-right">Ditransfer</Th>
                <Th>Status</Th>
                <Th className="text-right">Aksi</Th>
              </tr>
            </THead>
            <TBody>
              {data.items.map((p) => {
                const bank = parseBankSnapshot(p.bankSnapshot);
                return (
                  <Tr key={p.id}>
                    <Td>
                      <p className="font-medium text-slate-900">{p.user.name}</p>
                      <p className="text-tremor-label text-slate-500">{p.user.email}</p>
                      <p className="text-tremor-label text-slate-400">Diajukan {formatRelative(p.createdAt)}</p>
                    </Td>
                    <Td label="Rekening">
                      {bank ? (
                        <>
                          <p className="text-slate-900">{bank.bankName}</p>
                          <p className="font-mono text-tremor-label text-slate-600">{bank.accountNumber}</p>
                          <p className="text-tremor-label text-slate-500">a.n. {bank.accountHolderName}</p>
                        </>
                      ) : (
                        <span className="text-tremor-label text-red-600">Snapshot rusak</span>
                      )}
                    </Td>
                    <Td label="Diminta" className="tabular text-right">{formatIDR(Number(p.amountRequested))}</Td>
                    <Td label="Ditransfer" className="tabular text-right font-semibold text-slate-900">
                      {formatIDR(Number(p.netTransferAmount))}
                      {Number(p.adminFee) > 0 ? <p className="text-tremor-label font-normal text-slate-500">biaya {formatIDR(Number(p.adminFee))}</p> : null}
                    </Td>
                    <Td label="Status">
                      <StatusBadge kind="payout" value={p.status} />
                      {p.processedAt ? <p className="mt-1 text-tremor-label text-slate-500">{formatDateTime(p.processedAt)}</p> : null}
                      {p.adminNotes ? <p className="mt-0.5 max-w-[200px] text-tremor-label text-slate-500">{p.adminNotes}</p> : null}
                    </Td>
                    <Td className="text-right">
                      {p.status === "PENDING" ? (
                        <PayoutReviewActions
                          payoutId={p.id}
                          clipperName={p.user.name}
                          amountRequested={Number(p.amountRequested)}
                          adminFee={Number(p.adminFee)}
                          netTransferAmount={Number(p.netTransferAmount)}
                          bank={bank}
                        />
                      ) : p.receiptObjectKey ? (
                        <a
                          href={`/api/media/receipts/${p.id}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-tremor-label font-medium text-blue-600 hover:underline"
                        >
                          <FileImage className="h-3.5 w-3.5" aria-hidden /> Bukti transfer
                        </a>
                      ) : (
                        <span className="text-tremor-label text-slate-400">-</span>
                      )}
                    </Td>
                  </Tr>
                );
              })}
            </TBody>
          </Table>
        )}
        <Pagination basePath="/admin/payouts" params={searchParams} page={data.page} pageCount={data.pageCount} total={data.total} />
      </Card>
    </>
  );
}
