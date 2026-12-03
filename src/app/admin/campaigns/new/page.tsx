import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { Card, CardBody } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { CampaignForm } from "@/components/admin/CampaignForm";
import { EMPTY_CAMPAIGN } from "@/components/admin/campaign-form-values";
import { requireRole } from "@/lib/auth/session";
import { getPlatformConfig } from "@/services/platformConfig";

export const metadata = { title: "Kampanye baru" };

export default async function NewCampaignPage() {
  await requireRole("ADMIN");
  const { row: platform } = await getPlatformConfig();
  return (
    <>
      <PageHeader
        eyebrow={
          <Link href="/admin/campaigns" className="inline-flex items-center gap-1 hover:text-slate-700">
            <ChevronLeft className="h-3.5 w-3.5" aria-hidden /> Kampanye
          </Link>
        }
        title="Kampanye baru"
        description="Isi video sumber, budget, dan tarif per 1.000 views. Anda bisa langsung mempublikasikan atau menyimpannya sebagai draft dulu."
      />
      <Card>
        <CardBody className="p-4 sm:p-6">
          <CampaignForm initial={EMPTY_CAMPAIGN} cutoffDay={platform.cutoffDayOfMonth} />
        </CardBody>
      </Card>
    </>
  );
}
