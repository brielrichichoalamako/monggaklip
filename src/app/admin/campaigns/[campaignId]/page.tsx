import Link from "next/link";
import { notFound } from "next/navigation";
import { BarChart3, ChevronLeft, ExternalLink, Eye, FolderDown, Globe, Link2, Pencil, Users, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { KpiCard } from "@/components/ui/kpi-card";
import { StatusBadge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { LinkedText } from "@/components/ui/linked-text";
import { EmptyState } from "@/components/ui/empty-state";
import { PlatformIcon } from "@/components/ui/brand";
import { Table, TBody, Td, Th, THead, Tr } from "@/components/ui/table";
import { CampaignThumb } from "@/components/campaign/CampaignCard";
import { CampaignStatusActions } from "@/components/admin/CampaignStatusActions";
import { ConfirmActionButton } from "@/components/ui/confirm-action";
import { requireRole } from "@/lib/auth/session";
import { formatIDR, formatInt } from "@/lib/finance";
import { formatDate, formatRelative, shortUrl } from "@/lib/format";
import { PLATFORM_LABELS, SETTLEMENT_MODE_LABELS, SUBMISSION_STATUS_LABELS, SUBMISSION_STATUSES, TERMS } from "@/lib/constants";
import { getCampaign, getCampaignStats } from "@/services/campaigns";
import { listSubmissionsAdmin } from "@/services/submissions";

export const metadata = { title: "Detail kampanye" };

export default async function CampaignDetailPage({ params }: { params: { campaignId: string } }) {
  await requireRole("ADMIN");
  const campaign = await getCampaign(params.campaignId);
  if (!campaign) notFound();

  const [stats, recent] = await Promise.all([
    getCampaignStats(campaign.id),
    listSubmissionsAdmin({ campaignId: campaign.id, page: 1 }),
  ]);

  const submissionTotal = Object.values(stats.byStatus).reduce((a, b) => a + b, 0);

  return (
    <>
      <PageHeader
        eyebrow={
          <Link href="/admin/campaigns" className="inline-flex items-center gap-1 hover:text-slate-700">
            <ChevronLeft className="h-3.5 w-3.5" aria-hidden /> Kampanye
          </Link>
        }
        title={campaign.title}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <StatusBadge kind="campaign" value={campaign.status} />
            <StatusBadge kind="settlementMode" value={campaign.settlementMode} />
            <span>Dibuat {formatDate(campaign.createdAt)}</span>
            {campaign.endDate ? <span>· Berakhir {formatDate(campaign.endDate)}</span> : null}
          </span>
        }
        actions={
          <>
            <Button asChild size="sm">
              <Link href={`/admin/campaigns/${campaign.id}/edit`}>
                <Pencil className="h-3.5 w-3.5" aria-hidden /> Edit kampanye
              </Link>
            </Button>
            <Button asChild size="sm" variant="outline">
              <Link href={`/admin/analytics/kampanye?campaign=${campaign.id}`}>
                <BarChart3 className="h-3.5 w-3.5" aria-hidden /> Analitik
              </Link>
            </Button>
            <CampaignStatusActions campaignId={campaign.id} status={campaign.status} />
            <ConfirmActionButton
              url={`/api/admin/campaigns/${campaign.id}`}
              label="Hapus"
              title="Hapus kampanye?"
              description={`"${campaign.title}" akan dihapus permanen beserta tarifnya. Tindakan ini tidak bisa dibatalkan.`}
              confirmLabel="Ya, hapus"
              redirectTo="/admin/campaigns"
              disabledReason={submissionTotal > 0 ? "Sudah ada setoran. Selesaikan kampanye, jangan dihapus." : undefined}
            />
          </>
        }
      />

      {campaign.status === "DRAFT" ? (
        <div className="mb-4 flex flex-col gap-3 rounded-tremor-default border border-amber-200 bg-amber-50/90 px-4 py-3 text-tremor-default text-amber-900 sm:mb-6 sm:flex-row sm:items-center sm:justify-between">
          <p>
            Kampanye ini masih berupa <strong>Draft</strong> dan belum tampil di landing page maupun dashboard clipper. Lengkapi seluruh informasi lalu klik{" "}
            <strong>Publikasikan</strong>.
          </p>
          <Button asChild size="sm" variant="outline" className="shrink-0 bg-white">
            <Link href={`/admin/campaigns/${campaign.id}/edit`}>
              <Pencil className="h-3.5 w-3.5" aria-hidden /> Lengkapi draft
            </Link>
          </Button>
        </div>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-4">
        <KpiCard
          label="Budget terpakai"
          value={formatIDR(campaign.usedBudget)}
          hint={`Sisa ${formatIDR(campaign.remainingBudget)}`}
          icon={<Wallet className="h-4 w-4" />}
          footer={<Progress value={campaign.budgetRatio} />}
        />
        <KpiCard label="Total views" value={formatInt(stats.totalViews)} hint="Semua setoran" icon={<Eye className="h-4 w-4" />} tone="violet" />
        <KpiCard label="Clipper terlibat" value={formatInt(stats.clipperCount)} icon={<Users className="h-4 w-4" />} tone="emerald" />
        <KpiCard
          label="Setoran"
          value={formatInt(submissionTotal)}
          hint={SUBMISSION_STATUSES.filter((s) => stats.byStatus[s])
            .map((s) => `${stats.byStatus[s]} ${SUBMISSION_STATUS_LABELS[s].toLowerCase()}`)
            .join(" · ") || "Belum ada setoran"}
          tone="amber"
          href={`/admin/submissions?campaignId=${campaign.id}`}
        />
      </div>

      <div className="mt-5 grid gap-4 sm:mt-6 sm:gap-6 xl:grid-cols-3">
        <Card className="h-fit overflow-hidden xl:col-span-2">
          <CampaignThumb campaign={campaign} className={campaign.thumbnailKey ? "aspect-video" : "aspect-[4/1] min-h-28"} />
          <CardHeader
            title="Detail kampanye"
            description="Brief, budget, dan tarif yang dilihat clipper."
            action={
              <Button asChild size="sm" variant="outline">
                <Link href={`/admin/campaigns/${campaign.id}/edit`}>
                  <Pencil className="h-3.5 w-3.5" aria-hidden /> Edit
                </Link>
              </Button>
            }
          />
          <CardBody className="space-y-6">
            <div>
              <p className="text-tremor-label font-medium uppercase tracking-wide text-slate-500">Deskripsi & aturan</p>
              {campaign.description ? (
                <LinkedText text={campaign.description} className="mt-1.5 text-tremor-default leading-6 text-slate-700" />
              ) : (
                <p className="mt-1.5 text-tremor-default italic text-slate-400">Belum diisi.</p>
              )}
            </div>

            <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
              <DetailItem label="Total budget" value={formatIDR(campaign.totalBudget)} />
              <DetailItem label={TERMS.earnCap} value={campaign.maxEarnPerVideo === null ? "Tanpa batas" : formatIDR(campaign.maxEarnPerVideo)} />
              <DetailItem label={TERMS.minViews} value={`${formatInt(campaign.minViewsThreshold)} views per video`} />
              <DetailItem
                label={TERMS.viewCap}
                value={campaign.maxViewsPerVideo === null ? "Tanpa batas" : `${formatInt(campaign.maxViewsPerVideo)} views per video`}
              />
              <DetailItem label={TERMS.settlementMode} value={SETTLEMENT_MODE_LABELS[campaign.settlementMode]} />
              <DetailItem
                label="Masa hitung views"
                value={campaign.endDate ? `Otomatis sampai ${formatDate(campaign.endDate)}` : "Otomatis sampai budget habis"}
              />
              <DetailItem label="Tanggal berakhir" value={campaign.endDate ? formatDate(campaign.endDate) : "Tidak ditentukan"} />
              <DetailItem label="Terakhir diubah" value={formatRelative(campaign.updatedAt)} />
            </dl>

            <div>
              <p className="text-tremor-label font-medium uppercase tracking-wide text-slate-500">{TERMS.rate}</p>
              <ul className="mt-2 grid gap-2 sm:grid-cols-3">
                {campaign.rates.map((r) => (
                  <li
                    key={r.platform}
                    className={`flex items-center justify-between gap-2 rounded-tremor-default border px-3 py-2.5 ${r.isEnabled ? "border-slate-200" : "border-dashed border-slate-200 bg-slate-50 text-slate-400"}`}
                  >
                    <span className="inline-flex items-center gap-2 text-tremor-default">
                      <PlatformIcon platform={r.platform} className={r.isEnabled ? "text-slate-700" : ""} />
                      {PLATFORM_LABELS[r.platform]}
                    </span>
                    <span className={`tabular text-tremor-default font-semibold ${r.isEnabled ? "text-slate-900" : ""}`}>
                      {r.isEnabled ? formatIDR(r.cpmRate) : "Nonaktif"}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </CardBody>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader title="Bahan untuk clipper" />
            <CardBody className="space-y-2">
              {campaign.youtubeSourceUrl ? (
                <a href={campaign.youtubeSourceUrl} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-tremor-default text-blue-600 hover:underline">
                  <Link2 className="h-4 w-4" aria-hidden /> Link referensi sosmed <ExternalLink className="h-3.5 w-3.5" aria-hidden />
                </a>
              ) : null}
              {campaign.appUrl ? (
                <a href={campaign.appUrl} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-tremor-default text-blue-600 hover:underline">
                  <Globe className="h-4 w-4" aria-hidden /> Link game / aplikasi / web <ExternalLink className="h-3.5 w-3.5" aria-hidden />
                </a>
              ) : null}
              {campaign.materialsUrl ? (
                <a href={campaign.materialsUrl} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-tremor-default text-blue-600 hover:underline">
                  <FolderDown className="h-4 w-4" aria-hidden /> Folder bahan <ExternalLink className="h-3.5 w-3.5" aria-hidden />
                </a>
              ) : null}
              {!campaign.youtubeSourceUrl && !campaign.appUrl && !campaign.materialsUrl ? (
                <p className="text-tremor-label text-slate-500">Belum ada link referensi, game/aplikasi/web, atau folder bahan.</p>
              ) : null}
            </CardBody>
          </Card>

          <Card>
            <CardHeader
              title="Setoran terbaru"
              action={
                <Link href={`/admin/submissions?campaignId=${campaign.id}`} className="text-tremor-label font-medium text-blue-600 hover:underline">
                  Lihat semua
                </Link>
              }
            />
            {recent.items.length === 0 ? (
              <EmptyState title="Belum ada setoran" className="py-8" />
            ) : (
              <Table className="[&_table]:min-w-0">
                <THead>
                  <tr>
                    <Th>Video</Th>
                    <Th>Status</Th>
                    <Th className="text-right">Views</Th>
                  </tr>
                </THead>
                <TBody>
                  {recent.items.slice(0, 8).map((s) => (
                    <Tr key={s.id}>
                      <Td>
                        <a href={s.videoUrl} target="_blank" rel="noopener noreferrer" className="block max-w-[220px] truncate text-slate-900 hover:text-blue-600 md:max-w-[160px]">
                          {shortUrl(s.videoUrl, 28)}
                        </a>
                        <span className="text-tremor-label text-slate-500">
                          {s.clipper.name} · {formatRelative(s.createdAt)}
                        </span>
                      </Td>
                      <Td label="Status">
                        <StatusBadge kind="submission" value={s.status} />
                      </Td>
                      <Td label="Views" className="tabular text-right">{formatInt(s.currentViews)}</Td>
                    </Tr>
                  ))}
                </TBody>
              </Table>
            )}
          </Card>
        </div>
      </div>
    </>
  );
}

function DetailItem({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-tremor-label text-slate-500">{label}</dt>
      <dd className="tabular mt-0.5 text-tremor-default font-medium text-slate-900">{value}</dd>
    </div>
  );
}
