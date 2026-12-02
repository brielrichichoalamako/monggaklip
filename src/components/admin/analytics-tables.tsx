import type { ReactNode } from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { Pagination, buildHref } from "@/components/ui/query-links";
import { Table, TBody, Td, Th, THead, Tr } from "@/components/ui/table";
import { formatIDR, formatInt } from "@/lib/finance";
import { TERMS } from "@/lib/constants";
import type { Paginated, SearchParams } from "@/lib/pagination";
import type { CampaignFinanceRow, ClipperFinanceRow } from "@/services/analytics";

function budgetPercent(used: number, total: number) {
  if (total <= 0) return 0;
  return Math.min(100, Math.round((used / total) * 100));
}

export function ClipperFinanceTable({
  data,
  basePath,
  params,
  variant,
  action,
}: {
  data: Paginated<ClipperFinanceRow>;
  basePath: string;
  params: SearchParams;
  variant: "money" | "full";
  action?: ReactNode;
}) {
  return (
    <Card>
      <CardHeader
        title="Per clipper"
        description={
          variant === "money"
            ? "Pencairan pada rentang, saldo dan tutup buku saat ini"
            : "Pendapatan dan pencairan pada rentang. Saldo adalah angka saat ini."
        }
        action={action}
        actionClassName="max-sm:w-full"
      />
      {data.items.length === 0 ? (
        <EmptyState title="Belum ada clipper" description="Coba kata lain, atau tampilkan semua status." className="py-10" />
      ) : (
        <>
          {/* Mobile-first card list */}
          <ul className="divide-y divide-slate-100 md:hidden">
            {data.items.map((row) => {
              const href =
                variant === "full"
                  ? buildHref(basePath, params, { clipper: row.id, detail: undefined })
                  : buildHref("/admin/analytics/clipper", params, { clipper: row.id, detail: undefined, page: undefined });
              return (
                <li key={row.id}>
                  <Link href={href} className="block px-4 py-3.5 transition-colors active:bg-slate-50">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="truncate font-medium text-slate-900">{row.name}</span>
                          {!row.isActive ? <Badge color="red">Nonaktif</Badge> : null}
                        </div>
                        <p className="mt-0.5 truncate text-tremor-label text-slate-500">{row.email}</p>
                      </div>
                      <ChevronRight className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" aria-hidden />
                    </div>

                    {variant === "full" ? (
                      <>
                        <div className="mt-3 grid grid-cols-3 gap-2 rounded-xl bg-slate-50/90 px-3 py-2.5">
                          <div className="min-w-0">
                            <p className="text-[11px] text-slate-500">Pendapatan</p>
                            <p className="tabular mt-0.5 truncate text-xs font-semibold text-emerald-700 xs:text-sm">
                              {formatIDR(row.earnedInRange)}
                            </p>
                          </div>
                          <div className="min-w-0">
                            <p className="text-[11px] text-slate-500">Views</p>
                            <p className="tabular mt-0.5 truncate text-xs font-semibold text-slate-900 xs:text-sm">
                              {formatInt(row.viewsInRange)}
                            </p>
                          </div>
                          <div className="min-w-0 text-right">
                            <p className="text-[11px] text-slate-500">Kampanye</p>
                            <p className="tabular mt-0.5 text-xs font-semibold text-slate-900 xs:text-sm">
                              {formatInt(row.campaignsJoined)}
                            </p>
                          </div>
                        </div>
                        <dl className="mt-2.5 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-tremor-label">
                          <div className="flex items-center gap-1.5">
                            <dt className="text-slate-500">{TERMS.paidOut}:</dt>
                            <dd className="tabular font-medium text-slate-900">{formatIDR(row.paidInRange)}</dd>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <dt className="text-slate-500">Saldo:</dt>
                            <dd className="tabular font-medium text-slate-700">{formatIDR(row.balanceNow)}</dd>
                          </div>
                          {row.accruedNow > 0 ? (
                            <div className="flex items-center gap-1.5">
                              <dt className="text-slate-500">Tutup buku:</dt>
                              <dd className="tabular font-medium text-violet-700">{formatIDR(row.accruedNow)}</dd>
                            </div>
                          ) : null}
                        </dl>
                      </>
                    ) : (
                      <div className="mt-3 grid grid-cols-2 gap-2 rounded-xl bg-slate-50/90 px-3 py-2.5 xs:grid-cols-3">
                        <div className="min-w-0">
                          <p className="text-[11px] text-slate-500">{TERMS.paidOut}</p>
                          <p className="tabular mt-0.5 truncate text-xs font-semibold text-slate-900 xs:text-sm">
                            {formatIDR(row.paidInRange)}
                          </p>
                        </div>
                        <div className="min-w-0">
                          <p className="text-[11px] text-slate-500">Saldo saat ini</p>
                          <p className="tabular mt-0.5 truncate text-xs font-semibold text-emerald-700 xs:text-sm">
                            {formatIDR(row.balanceNow)}
                          </p>
                        </div>
                        <div className="col-span-2 min-w-0 xs:col-span-1 xs:text-right">
                          <p className="text-[11px] text-slate-500">{TERMS.accrued}</p>
                          <p className="tabular mt-0.5 truncate text-xs font-medium text-slate-700 xs:text-sm">
                            {row.accruedNow > 0 ? formatIDR(row.accruedNow) : <span className="text-slate-400">-</span>}
                          </p>
                        </div>
                      </div>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>

          {/* Desktop table */}
          <div className="hidden md:block">
            <Table>
              <THead>
                <tr>
                  <Th>Clipper</Th>
                  {variant === "full" ? (
                    <>
                      <Th className="text-right">Kampanye diikuti</Th>
                      <Th className="text-right">Views</Th>
                      <Th className="text-right">Pendapatan</Th>
                    </>
                  ) : null}
                  <Th className="text-right">{TERMS.paidOut}</Th>
                  <Th className="text-right">Saldo saat ini</Th>
                  <Th className="text-right">{TERMS.accrued}</Th>
                </tr>
              </THead>
              <TBody>
                {data.items.map((row) => (
                  <Tr key={row.id}>
                    <Td>
                      <Link
                        href={
                          variant === "full"
                            ? buildHref(basePath, params, { clipper: row.id, detail: undefined })
                            : buildHref("/admin/analytics/clipper", params, { clipper: row.id, detail: undefined, page: undefined })
                        }
                        className="font-medium text-slate-900 hover:text-blue-600"
                      >
                        {row.name}
                      </Link>
                      <p className="max-w-[220px] truncate text-tremor-label text-slate-500">{row.email}</p>
                      {!row.isActive ? <p className="text-tremor-label text-red-600">Nonaktif</p> : null}
                    </Td>
                    {variant === "full" ? (
                      <>
                        <Td label="Kampanye diikuti" className="tabular text-right">
                          {formatInt(row.campaignsJoined)}
                        </Td>
                        <Td label="Views" className="tabular text-right">
                          {formatInt(row.viewsInRange)}
                        </Td>
                        <Td label="Pendapatan" className="tabular text-right font-medium text-emerald-700">
                          {formatIDR(row.earnedInRange)}
                        </Td>
                      </>
                    ) : null}
                    <Td label={TERMS.paidOut} className="tabular text-right font-medium text-slate-900">
                      {formatIDR(row.paidInRange)}
                    </Td>
                    <Td label="Saldo saat ini" className="tabular text-right">
                      {formatIDR(row.balanceNow)}
                    </Td>
                    <Td label={TERMS.accrued} className="tabular text-right">
                      {row.accruedNow > 0 ? formatIDR(row.accruedNow) : <span className="text-slate-300">-</span>}
                    </Td>
                  </Tr>
                ))}
              </TBody>
            </Table>
          </div>
        </>
      )}
      <Pagination basePath={basePath} params={params} page={data.page} pageCount={data.pageCount} total={data.total} />
    </Card>
  );
}

export function CampaignFinanceTable({
  data,
  basePath,
  params,
}: {
  data: Paginated<CampaignFinanceRow>;
  basePath: string;
  params: SearchParams;
}) {
  return (
    <Card>
      <CardHeader title="Per kampanye" description="Budget saat ini. Views dan pendapatan mengikuti rentang yang dipilih." />
      {data.items.length === 0 ? (
        <EmptyState title="Belum ada kampanye" description="Coba nama lain, atau tampilkan semua status." className="py-10" />
      ) : (
        <>
          {/* Mobile-first card list */}
          <ul className="divide-y divide-slate-100 md:hidden">
            {data.items.map((row) => {
              const pct = budgetPercent(row.budgetUsed, row.budgetTotal);
              return (
                <li key={row.id}>
                  <Link
                    href={buildHref(basePath, params, { campaign: row.id, detail: undefined })}
                    className="block px-4 py-3.5 transition-colors active:bg-slate-50"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="line-clamp-2 font-medium text-slate-900">{row.title}</p>
                        <div className="mt-1.5">
                          <StatusBadge kind="campaign" value={row.status} />
                        </div>
                      </div>
                      <ChevronRight className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" aria-hidden />
                    </div>

                    <div className="mt-3">
                      <div className="flex items-baseline justify-between gap-2 text-tremor-label">
                        <span className="text-slate-500">Budget terpakai ({pct}%)</span>
                        <span className="tabular font-medium text-slate-900">
                          {formatIDR(row.budgetUsed)}{" "}
                          <span className="font-normal text-slate-400">/ {formatIDR(row.budgetTotal)}</span>
                        </span>
                      </div>
                      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-100">
                        <div
                          className={pct >= 90 ? "h-full rounded-full bg-amber-500" : "h-full rounded-full bg-blue-500"}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>

                    <div className="mt-3 grid grid-cols-3 gap-2 rounded-xl bg-slate-50/90 px-3 py-2.5">
                      <div className="min-w-0">
                        <p className="text-[11px] text-slate-500">Pendapatan</p>
                        <p className="tabular mt-0.5 truncate text-xs font-semibold text-emerald-700 xs:text-sm">
                          {formatIDR(row.earnedInRange)}
                        </p>
                      </div>
                      <div className="min-w-0">
                        <p className="text-[11px] text-slate-500">Views</p>
                        <p className="tabular mt-0.5 truncate text-xs font-semibold text-slate-900 xs:text-sm">
                          {formatInt(row.viewsInRange)}
                        </p>
                      </div>
                      <div className="min-w-0 text-right">
                        <p className="text-[11px] text-slate-500">Clipper</p>
                        <p className="tabular mt-0.5 text-xs font-semibold text-slate-900 xs:text-sm">
                          {formatInt(row.clipperCount)}
                        </p>
                      </div>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>

          {/* Desktop table */}
          <div className="hidden md:block">
            <Table>
              <THead>
                <tr>
                  <Th>Kampanye</Th>
                  <Th className="text-right">Budget terpakai</Th>
                  <Th className="text-right">Clipper</Th>
                  <Th className="text-right">Views</Th>
                  <Th className="text-right">Pendapatan</Th>
                </tr>
              </THead>
              <TBody>
                {data.items.map((row) => (
                  <Tr key={row.id}>
                    <Td>
                      <Link
                        href={buildHref(basePath, params, { campaign: row.id, detail: undefined })}
                        className="block max-w-[280px] truncate font-medium text-slate-900 hover:text-blue-600"
                      >
                        {row.title}
                      </Link>
                      <div className="mt-1">
                        <StatusBadge kind="campaign" value={row.status} />
                      </div>
                    </Td>
                    <Td label="Budget terpakai" className="tabular text-right">
                      <span className="font-medium text-slate-900">{formatIDR(row.budgetUsed)}</span>
                      <p className="text-tremor-label text-slate-400">dari {formatIDR(row.budgetTotal)}</p>
                    </Td>
                    <Td label="Clipper" className="tabular text-right">
                      {formatInt(row.clipperCount)}
                    </Td>
                    <Td label="Views" className="tabular text-right">
                      {formatInt(row.viewsInRange)}
                    </Td>
                    <Td label="Pendapatan" className="tabular text-right font-medium text-emerald-700">
                      {formatIDR(row.earnedInRange)}
                    </Td>
                  </Tr>
                ))}
              </TBody>
            </Table>
          </div>
        </>
      )}
      <Pagination basePath={basePath} params={params} page={data.page} pageCount={data.pageCount} total={data.total} />
    </Card>
  );
}
