import Link from "next/link";
import { CheckCircle2, CircleDashed } from "lucide-react";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { SearchBox } from "@/components/ui/search-box";
import { FilterTabs, Pagination } from "@/components/ui/query-links";
import { Table, TBody, Td, Th, THead, Tr } from "@/components/ui/table";
import { UserStatusToggle } from "@/components/admin/UserStatusToggle";
import { requireRole } from "@/lib/auth/session";
import { formatIDR, formatInt } from "@/lib/finance";
import { formatDate } from "@/lib/format";
import { parsePage, pickParam, searchQuery, type SearchParams } from "@/lib/pagination";
import { listClippers } from "@/services/clippers";

export const metadata = { title: "Clipper" };

function Check({ ok, label }: { ok: boolean; label: string }) {
  return (
    <span className={ok ? "inline-flex items-center gap-1 text-emerald-700" : "inline-flex items-center gap-1 text-slate-400"}>
      {ok ? <CheckCircle2 className="h-3.5 w-3.5" aria-hidden /> : <CircleDashed className="h-3.5 w-3.5" aria-hidden />}
      {label}
    </span>
  );
}

export default async function AdminClippersPage({ searchParams }: { searchParams: SearchParams }) {
  await requireRole("ADMIN");
  const status = pickParam(searchParams, "status", ["active", "inactive"] as const);
  const data = await listClippers({ q: searchQuery(searchParams), status, page: parsePage(searchParams) });

  return (
    <>
      <PageHeader title="Clipper" description="Daftar clipper terdaftar beserta kelengkapan akun, performa, dan saldo. Klik nama untuk melihat grafik dan rincian per kampanye." />

      <Card>
        <div className="flex flex-col gap-3 border-b border-slate-200 px-4 pt-2 sm:flex-row sm:items-end sm:justify-between">
          <FilterTabs
            basePath="/admin/clippers"
            params={searchParams}
            value={status}
            options={[
              { value: undefined, label: "Semua" },
              { value: "active", label: "Aktif" },
              { value: "inactive", label: "Nonaktif" },
            ]}
          />
          <div className="pb-2">
            <SearchBox placeholder="Cari nama atau email" />
          </div>
        </div>

        {data.items.length === 0 ? (
          <EmptyState title="Belum ada clipper" description="Clipper mendaftar sendiri lewat halaman Daftar." />
        ) : (
          <Table>
            <THead>
              <tr>
                <Th>Clipper</Th>
                <Th>Kelengkapan</Th>
                <Th className="text-right">Kampanye diikuti</Th>
                <Th className="text-right">Setoran</Th>
                <Th className="text-right">Views</Th>
                <Th className="text-right">Pendapatan</Th>
                <Th className="text-right">Saldo</Th>
                <Th className="text-right">Aksi</Th>
              </tr>
            </THead>
            <TBody>
              {data.items.map((u) => (
                <Tr key={u.id}>
                  <Td>
                    <div className="flex flex-wrap items-center gap-2">
                      <Link href={`/admin/clippers/${u.id}`} className="font-medium text-slate-900 hover:text-blue-600">
                        {u.name}
                      </Link>
                      {!u.isActive ? <Badge color="red">Nonaktif</Badge> : null}
                      {!u.emailVerified ? <Badge color="amber">Email belum verifikasi</Badge> : null}
                    </div>
                    <p className="break-all text-tremor-label text-slate-500">{u.email}</p>
                    <p className="text-tremor-label text-slate-400">
                      Bergabung {formatDate(u.createdAt)}
                      {u.whatsapp ? ` · WA ${u.whatsapp}` : ""}
                    </p>
                  </Td>
                  <Td label="Kelengkapan">
                    <div className="flex flex-col gap-0.5 text-tremor-label max-md:items-end">
                      <Check ok={u.hasBankAccount} label="Rekening" />
                      <Check ok={u.verifiedAccounts > 0} label={`${u.verifiedAccounts} akun sosmed`} />
                    </div>
                  </Td>
                  <Td label="Kampanye diikuti" className="tabular text-right">{formatInt(u.campaignsJoined)}</Td>
                  <Td label="Setoran" className="tabular text-right">{formatInt(u.submissionCount)}</Td>
                  <Td label="Views" className="tabular text-right">{formatInt(u.totalViews)}</Td>
                  <Td label="Pendapatan" className="tabular text-right">{formatIDR(u.totalEarned)}</Td>
                  <Td label="Saldo" className="tabular text-right font-semibold text-slate-900">{formatIDR(u.balance)}</Td>
                  <Td className="text-right">
                    <UserStatusToggle userId={u.id} name={u.name} isActive={u.isActive} />
                  </Td>
                </Tr>
              ))}
            </TBody>
          </Table>
        )}
        <Pagination basePath="/admin/clippers" params={searchParams} page={data.page} pageCount={data.pageCount} total={data.total} />
      </Card>
    </>
  );
}
