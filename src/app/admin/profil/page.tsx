import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { ProfileForm } from "@/components/profile/ProfileForm";
import { requireRole } from "@/lib/auth/session";
import { resolveAvatarUrl } from "@/lib/avatar";
import { getProfile } from "@/services/clippers";

export const metadata = { title: "Profil saya" };
export const dynamic = "force-dynamic";

export default async function AdminProfilePage() {
  const user = await requireRole("ADMIN");
  const profile = await getProfile(user.id);

  return (
    <>
      <PageHeader title="Profil saya" description="Foto profil, nama, dan nomor WhatsApp yang tampil untuk tim Mongga Klip." />
      <Card>
        <CardHeader title="Profil" />
        <CardBody>
          <ProfileForm
            endpoint="/api/admin/profile"
            idPrefix="admin-profile"
            whatsappHint="Kosongkan jika tidak ingin ditampilkan."
            initial={{
              name: profile?.name ?? user.name,
              email: user.email,
              whatsapp: profile?.whatsapp ?? "",
              avatarUrl: resolveAvatarUrl(profile?.image ?? user.image, user.id),
            }}
          />
        </CardBody>
      </Card>
    </>
  );
}
