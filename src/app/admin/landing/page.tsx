import { LandingContentForm } from "@/components/admin/landing/LandingContentForm";
import { PageHeader } from "@/components/ui/page-header";
import { requireRole } from "@/lib/auth/session";
import { getLandingContentForEdit } from "@/services/siteContent";

export const metadata = { title: "Konten landing" };
export const dynamic = "force-dynamic";

export default async function AdminLandingPage() {
  await requireRole("ADMIN");
  const content = await getLandingContentForEdit();

  return (
    <>
      <PageHeader
        title="Konten landing"
        description="Ubah kata, logo, dan gambar di landing page serta halaman masuk/daftar tanpa deploy. Perubahan langsung tayang setelah disimpan."
      />
      <LandingContentForm initial={content} />
    </>
  );
}
