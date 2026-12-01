import { ExternalLink, Info } from "lucide-react";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { StatusBadge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { SearchBox } from "@/components/ui/search-box";
import { CopyButton } from "@/components/ui/copy-button";
import { FilterTabs, Pagination } from "@/components/ui/query-links";
import { PlatformIcon } from "@/components/ui/brand";
import { Table, TBody, Td, Th, THead, Tr } from "@/components/ui/table";
import { SocialAccountActions } from "@/components/admin/SocialAccountActions";
import { requireRole } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { formatRelative } from "@/lib/format";
import { firstParam, parsePage, pickParam, searchQuery, type SearchParams } from "@/lib/pagination";
import { PLATFORM_LABELS, SOCIAL_ACCOUNT_STATUS_LABELS, SOCIAL_ACCOUNT_STATUSES, type Platform } from "@/lib/constants";
import { listSocialAccountsAdmin } from "@/services/socialAccounts";

export const metadata = { title: "Verifikasi akun sosmed" };

export default async function AdminSocialAccountsPage({ searchParams }: { searchParams: SearchParams }) {
  await requireRole("ADMIN");
  const status =
    pickParam(searchParams, "status", SOCIAL_ACCOUNT_STATUSES) ?? (firstParam(searchParams, "status") === "ALL" ? undefined : "PENDING");
  const [data, counts] = await Promise.all([
    listSocialAccountsAdmin({ status, q: searchQuery(searchParams), page: parsePage(searchParams) }),
    prisma.socialAccount.groupBy({ by: ["status"], _count: { _all: true } }),
  ]);
  const countOf = (s: string) => counts.find((c) => c.status === s)?._count._all ?? 0;

  return (
    <>
      <PageHeader
        title="Verifikasi akun sosial media"
        description="Clipper hanya bisa menyetor video dari akun yang sudah diverifikasi."
      />

      <div className="mb-4 flex gap-3 rounded-tremor-default border border-blue-200 bg-blue-50 px-4 py-3 text-tremor-default text-blue-900">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" aria-hidden />
        <p>
          Buka profil akun, pastikan <strong>kode verifikasi</strong> (contoh MK-123456) tertulis di bio, lalu klik Verifikasi. Ini membuktikan akun memang milik clipper tersebut.
        </p>
      </div>

      <Card>
        <div className="flex flex-col gap-3 border-b border-slate-200 px-4 pt-2 sm:flex-row sm:items-end sm:justify-between">
          <FilterTabs
            basePath="/admin/social-accounts"
            params={searchParams}
            value={status ?? "ALL"}
            options={[
              ...SOCIAL_ACCOUNT_STATUSES.map((s) => ({ value: s, label: SOCIAL_ACCOUNT_STATUS_LABELS[s], count: countOf(s) })),
              { value: "ALL", label: "Semua" },
            ]}
          />
          <div className="pb-2">
            <SearchBox placeholder="Cari username, kode, email" />
          </div>
        </div>

        {data.items.length === 0 ? (
          <EmptyState title={status === "PENDING" ? "Tidak ada akun yang menunggu verifikasi" : "Tidak ada akun"} />
        ) : (
          <Table>
            <THead>
              <tr>
                <Th>Akun</Th>
                <Th>Pemilik</Th>
                <Th>Kode bio</Th>
                <Th>Status</Th>
                <Th>Ditambahkan</Th>
                <Th className="text-right">Aksi</Th>
              </tr>
            </THead>
            <TBody>
              {data.items.map((a) => (
                <Tr key={a.id}>
                  <Td>
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-8 w-8 items-center justify-center rounded-tremor-small bg-slate-100 text-slate-700">
                        <PlatformIcon platform={a.platform} />
                      </span>
                      <div>
                        <a href={a.profileUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-medium text-slate-900 hover:text-blue-600">
                          @{a.username} <ExternalLink className="h-3 w-3" aria-hidden />
                        </a>
                        <p className="text-tremor-label text-slate-500">{PLATFORM_LABELS[a.platform as Platform] ?? a.platform}</p>
                      </div>
                    </div>
                  </Td>
                  <Td label="Pemilik">
                    <p className="text-slate-900">{a.user.name}</p>
                    <p className="break-all text-tremor-label text-slate-500">{a.user.email}</p>
                  </Td>
                  <Td label="Kode bio">
                    <span className="inline-flex items-center gap-1 rounded-tremor-small bg-slate-100 px-2 py-1 font-mono text-xs font-semibold text-slate-800">
                      {a.verificationCode}
                      <CopyButton value={a.verificationCode} className="p-0.5" />
                    </span>
                  </Td>
                  <Td label="Status">
                    <StatusBadge kind="social" value={a.status} />
                  </Td>
                  <Td label="Ditambahkan" className="whitespace-nowrap text-slate-500">{formatRelative(a.createdAt)}</Td>
                  <Td className="text-right">
                    <SocialAccountActions accountId={a.id} status={a.status} />
                  </Td>
                </Tr>
              ))}
            </TBody>
          </Table>
        )}
        <Pagination basePath="/admin/social-accounts" params={searchParams} page={data.page} pageCount={data.pageCount} total={data.total} />
      </Card>
    </>
  );
}
