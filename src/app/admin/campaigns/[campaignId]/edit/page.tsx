import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { Card, CardBody } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { CampaignForm } from "@/components/admin/CampaignForm";
import { campaignToFormInitial } from "@/components/admin/campaign-form-values";
import { requireRole } from "@/lib/auth/session";
import { getCampaign, hasRecordedEarnings } from "@/services/campaigns";
import { getPlatformConfig } from "@/services/platformConfig";

export const metadata = { title: "Edit kampanye" };

export default async function EditCampaignPage({ params }: { params: { campaignId: string } }) {
  await requireRole("ADMIN");
  const campaign = await getCampaign(params.campaignId);
  if (!campaign) notFound();
  const settlementLocked = await hasRecordedEarnings(campaign.id);
  const { row: platform } = await getPlatformConfig();

  return (
    <>
      <PageHeader
        eyebrow={
          <Link href={`/admin/campaigns/${campaign.id}`} className="inline-flex items-center gap-1 hover:text-slate-700">
            <ChevronLeft className="h-3.5 w-3.5" aria-hidden /> {campaign.title}
          </Link>
        }
        title={campaign.status === "DRAFT" ? "Edit draft kampanye" : "Edit kampanye"}
        description={
          campaign.status === "DRAFT"
            ? "Kampanye ini masih berupa draft dan belum tampil ke clipper. Lengkapi isian lalu simpan draft atau langsung publikasikan."
            : "Perubahan tarif berlaku untuk views berikutnya, tidak mengubah pembayaran yang sudah tercatat."
        }
      />
      <Card>
        <CardBody className="p-4 sm:p-6">
          <CampaignForm initial={campaignToFormInitial(campaign, settlementLocked)} cutoffDay={platform.cutoffDayOfMonth} />
        </CardBody>
      </Card>
    </>
  );
}
