import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarClock, ChevronLeft, Clock, Download, ExternalLink, Eye, FolderDown, Globe, Link2, ShieldCheck, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { StatusBadge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { LinkedText } from "@/components/ui/linked-text";
import { PlatformIcon } from "@/components/ui/brand";
import { CampaignThumb } from "@/components/campaign/CampaignCard";
import { SubmitClipForm } from "@/components/clipper/SubmitClipForm";
import { requireRole } from "@/lib/auth/session";
import { formatIDR, formatInt } from "@/lib/finance";
import { formatDate, formatRelative, shortUrl } from "@/lib/format";
import { PLATFORM_LABELS, SETTLEMENT_MODE_HINTS, TERMS, type Platform } from "@/lib/constants";
import { getOpenCampaign } from "@/services/campaigns";
import { listVerifiedAccountsForUser } from "@/services/socialAccounts";
import { listSubmissionsClipper } from "@/services/submissions";

export const metadata = { title: "Detail kampanye" };

export default async function ClipperCampaignDetailPage({ params }: { params: { campaignId: string } }) {
  const user = await requireRole("CLIPPER");
  const campaign = await getOpenCampaign(params.campaignId);
  if (!campaign) notFound();

  const [accounts, mine] = await Promise.all([
    listVerifiedAccountsForUser(user.id),
    listSubmissionsClipper(user.id, { campaignId: campaign.id, page: 1 }),
  ]);
  const enabledPlatforms = new Set(campaign.rates.filter((r) => r.isEnabled).map((r) => r.platform));
  const usable = accounts
    .filter((a) => enabledPlatforms.has(a.platform as Platform))
    .map((a) => ({ id: a.id, platform: a.platform as Platform, username: a.username }));

  const rules = [
    { icon: Eye, text: `Views mulai dibayar setelah mencapai ${formatInt(campaign.minViewsThreshold)} views.` },
    {
      icon: Clock,
      text: campaign.endDate
        ? `Views dihitung otomatis sampai ${formatDate(campaign.endDate)}.`
        : "Views dihitung otomatis sampai budget kampanye habis.",
    },
    campaign.maxEarnPerVideo !== null
      ? { icon: Wallet, text: `Pendapatan maksimal ${formatIDR(campaign.maxEarnPerVideo)} per video.` }
      : { icon: Wallet, text: "Tidak ada batas pendapatan per video." },
    ...(campaign.maxViewsPerVideo !== null
      ? [{ icon: Eye, text: `Views yang dibayar maksimal ${formatInt(campaign.maxViewsPerVideo)} per video. Views di atasnya tidak dibayar.` }]
      : []),
    { icon: CalendarClock, text: SETTLEMENT_MODE_HINTS[campaign.settlementMode] },
    { icon: ShieldCheck, text: "Video harus diunggah dari akun yang sudah terverifikasi." },
  ];

  return (
    <>
      <PageHeader
        eyebrow={
          <Link href="/dashboard/campaigns" className="inline-flex items-center gap-1 hover:text-slate-700">
            <ChevronLeft className="h-3.5 w-3.5" aria-hidden /> Kampanye
          </Link>
        }
        title={campaign.title}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <StatusBadge kind="settlementMode" value={campaign.settlementMode} />
            <span>{campaign.endDate ? `Berakhir ${formatDate(campaign.endDate)}` : "Berjalan sampai budget habis"}</span>
          </span>
        }
      />

      <div className="grid gap-4 sm:gap-6 xl:grid-cols-3">
        <div className="space-y-4 sm:space-y-6 xl:col-span-2">
          <Card className="overflow-hidden">
            <CampaignThumb campaign={campaign} className={campaign.thumbnailKey ? "aspect-video" : "aspect-[4/1] min-h-28"} />
            <CardBody className="space-y-5">
              <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
                {campaign.youtubeSourceUrl ? (
                  <Button asChild>
                    <a href={campaign.youtubeSourceUrl} target="_blank" rel="noopener noreferrer">
                      <Link2 className="h-4 w-4" aria-hidden /> Buka referensi sosmed <ExternalLink className="h-3.5 w-3.5" aria-hidden />
                    </a>
                  </Button>
                ) : null}
                {campaign.appUrl ? (
                  <Button asChild variant="outline">
                    <a href={campaign.appUrl} target="_blank" rel="noopener noreferrer">
                      <Globe className="h-4 w-4" aria-hidden /> Buka game / aplikasi / web <ExternalLink className="h-3.5 w-3.5" aria-hidden />
                    </a>
                  </Button>
                ) : null}
                {campaign.materialsUrl ? (
                  <Button asChild variant="outline">
                    <a href={campaign.materialsUrl} target="_blank" rel="noopener noreferrer">
                      <FolderDown className="h-4 w-4" aria-hidden /> Unduh bahan video <Download className="h-3.5 w-3.5" aria-hidden />
                    </a>
                  </Button>
                ) : null}
                <Button asChild variant="outline" className="xl:hidden">
                  <a href="#setor">Langsung ke form setor</a>
                </Button>
              </div>
              <div>
                <h2 className="text-tremor-default font-semibold text-slate-900">Brief & aturan</h2>
                <LinkedText text={campaign.description} className="mt-2 text-tremor-default leading-relaxed text-slate-600" />
              </div>
              <ul className="grid gap-3 sm:grid-cols-2">
                {rules.map((r) => (
                  <li key={r.text} className="flex gap-2.5 rounded-tremor-default border border-slate-200 bg-slate-50/60 p-3 text-tremor-default text-slate-700">
                    <r.icon className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" aria-hidden />
                    {r.text}
                  </li>
                ))}
              </ul>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Setoran saya di kampanye ini" description={`${mine.total} video`} />
            {mine.items.length === 0 ? (
              <p className="px-5 py-6 text-center text-tremor-default text-slate-500">Belum ada setoran. Setor video pertama Anda di samping.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {mine.items.map((s) => (
                  <li key={s.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3 sm:px-5">
                    <PlatformIcon platform={s.platform} className="text-slate-500" />
                    <div className="min-w-0 flex-1 basis-40">
                      <a href={s.videoUrl} target="_blank" rel="noopener noreferrer" className="block truncate text-tremor-default font-medium text-slate-900 hover:text-blue-600">
                        {shortUrl(s.videoUrl, 40)}
                      </a>
                      <p className="text-tremor-label text-slate-500">
                        @{s.socialAccount.username} · {formatRelative(s.createdAt)}
                      </p>
                      {s.rejectionReason ? <p className="text-tremor-label text-red-600">Alasan: {s.rejectionReason}</p> : null}
                    </div>
                    <div className="w-full pl-7 sm:w-auto sm:pl-0 sm:text-right">
                      <StatusBadge kind="submission" value={s.status} />
                      <p className="tabular mt-1 text-tremor-label text-slate-500">
                        {s.status === "PENDING_REVIEW" && s.previewViews === null
                          ? "Belum ada data views"
                          : s.status === "APPROVED" && s.lastScrapedAt === null && s.previewViews !== null && s.currentViews === 0
                            ? `${formatInt(s.previewViews)} views saat disetor (belum dihitung)`
                            : `${formatInt(s.status === "PENDING_REVIEW" ? (s.previewViews ?? 0) : s.currentViews)} views`}{" "}
                        ·{" "}
                        {s.status === "PENDING_REVIEW"
                          ? s.previewEarnings !== null
                            ? `perkiraan ${formatIDR(s.previewEarnings)}`
                            : "perkiraan belum ada"
                          : formatIDR(Number(s.totalEarned))}
                      </p>
                      {s.pendingReading ? (
                        <p className="text-tremor-label text-amber-700">
                          {formatInt(s.pendingReading.latestViews)} views menunggu verifikasi · perkiraan {formatIDR(s.pendingReading.estimatedEarnings)}
                        </p>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <div className="space-y-4 sm:space-y-6">
          <Card>
            <CardHeader title={TERMS.rate} />
            <ul className="divide-y divide-slate-100">
              {campaign.rates
                .filter((r) => r.isEnabled)
                .map((r) => (
                  <li key={r.platform} className="flex items-center justify-between px-5 py-3">
                    <span className="flex items-center gap-2 text-tremor-default text-slate-700">
                      <PlatformIcon platform={r.platform} /> {PLATFORM_LABELS[r.platform]}
                    </span>
                    <span className="tabular font-semibold text-slate-900">{formatIDR(r.cpmRate)}</span>
                  </li>
                ))}
            </ul>
            <div className="border-t border-slate-100 px-5 py-4">
              <div className="mb-1.5 flex justify-between text-tremor-label text-slate-500">
                <span>Sisa budget</span>
                <span className="tabular font-medium text-slate-700">{formatIDR(campaign.remainingBudget)}</span>
              </div>
              <Progress value={campaign.budgetRatio} />
            </div>
          </Card>

          <Card id="setor" className="scroll-mt-20 xl:sticky xl:top-6">
            <CardHeader title="Setor link video" description="Unggah klip ke akun Anda dulu, lalu tempel link-nya di sini." />
            <CardBody>
              <SubmitClipForm campaignId={campaign.id} accounts={usable} />
            </CardBody>
          </Card>
        </div>
      </div>
    </>
  );
}
