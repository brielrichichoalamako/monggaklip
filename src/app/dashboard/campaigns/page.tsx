import { Megaphone } from "lucide-react";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { CampaignCard } from "@/components/campaign/CampaignCard";
import { requireRole } from "@/lib/auth/session";
import { listOpenCampaigns } from "@/services/campaigns";

export const metadata = { title: "Kampanye" };

export default async function ClipperCampaignsPage() {
  await requireRole("CLIPPER");
  const campaigns = await listOpenCampaigns(60);

  return (
    <>
      <PageHeader title="Kampanye aktif" description="Pilih kampanye, unduh bahan video, buat klip, lalu setor link video Anda." />
      {campaigns.length === 0 ? (
        <Card>
          <EmptyState title="Belum ada kampanye aktif" description="Cek lagi nanti. Kampanye baru biasanya dibuka setiap minggu." icon={<Megaphone className="h-5 w-5" />} />
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 sm:gap-5 xl:grid-cols-3">
          {campaigns.map((c) => (
            <CampaignCard key={c.id} campaign={c} href={`/dashboard/campaigns/${c.id}`} />
          ))}
        </div>
      )}
    </>
  );
}
