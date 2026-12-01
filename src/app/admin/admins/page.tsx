import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { Badge } from "@/components/ui/badge";
import { Table, TBody, Td, Th, THead, Tr } from "@/components/ui/table";
import { AddAdminDialog } from "@/components/admin/AddAdminDialog";
import { SetPrimaryAdminButton } from "@/components/admin/SetPrimaryAdminButton";
import { requireRole } from "@/lib/auth/session";
import { formatDate } from "@/lib/format";
import { listAdmins } from "@/services/admins";

export const metadata = { title: "Admin" };
export const dynamic = "force-dynamic";

export default async function AdminAdminsPage() {
  const me = await requireRole("ADMIN");
  const { items, canManage } = await listAdmins(me.id);

  return (
    <>
      <PageHeader
        title="Admin"
        description="Daftar admin panel ini. Admin utama bisa menambah admin baru dan memilih siapa yang menjadi admin utama."
        actions={canManage ? <AddAdminDialog /> : undefined}
      />

      {!canManage ? (
        <p className="mb-4 rounded-tremor-default border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          Hanya admin utama yang bisa menambah admin dan memilih admin utama.
        </p>
      ) : null}

      <Card>
        <Table>
          <THead>
            <tr>
              <Th>Admin</Th>
              <Th>Cara masuk</Th>
              <Th>Bergabung</Th>
              <Th className="text-right">Aksi</Th>
            </tr>
          </THead>
          <TBody>
            {items.map((a) => (
              <Tr key={a.id}>
                <Td>
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-medium text-slate-900">{a.name}</p>
                    {a.isPrimaryAdmin ? <Badge color="violet">Admin utama</Badge> : null}
                    {a.id === me.id ? <Badge color="blue">Anda</Badge> : null}
                    {!a.isActive ? <Badge color="red">Nonaktif</Badge> : null}
                  </div>
                  <p className="text-tremor-label text-slate-500">{a.email}</p>
                </Td>
                <Td label="Cara masuk">
                  <span className="text-tremor-label text-slate-600">
                    {[a.hasPassword ? "Email & password" : null, a.hasGoogle ? "Google" : null].filter(Boolean).join(" · ") ||
                      "Google (belum pernah masuk)"}
                  </span>
                </Td>
                <Td label="Bergabung" className="text-tremor-label text-slate-600">{formatDate(a.createdAt)}</Td>
                <Td className="text-right">
                  {canManage && !a.isPrimaryAdmin && a.isActive ? <SetPrimaryAdminButton userId={a.id} name={a.name} /> : null}
                </Td>
              </Tr>
            ))}
          </TBody>
        </Table>
      </Card>
    </>
  );
}
