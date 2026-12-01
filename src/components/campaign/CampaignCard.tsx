import Link from "next/link";
import { ArrowUpRight, Clapperboard, Clock, Eye } from "lucide-react";
import { PlatformIcon } from "@/components/ui/brand";
import { Progress } from "@/components/ui/progress";
import { StatusBadge } from "@/components/ui/badge";
import { formatIDR, formatInt } from "@/lib/finance";
import { formatDate } from "@/lib/format";
import { PLATFORM_LABELS } from "@/lib/constants";
import type { CampaignView } from "@/services/campaigns";

export function campaignThumbUrl(campaign: Pick<CampaignView, "id" | "updatedAt">) {
  return `/api/media/campaigns/${campaign.id}?v=${new Date(campaign.updatedAt).getTime()}`;
}

export function CampaignThumb({
  campaign,
  className = "aspect-video",
}: {
  campaign: Pick<CampaignView, "id" | "title" | "thumbnailKey" | "updatedAt">;
  className?: string;
}) {
  return (
    <div className={`relative overflow-hidden bg-gradient-to-br from-blue-600 via-blue-500 to-indigo-500 ${className}`}>
      {campaign.thumbnailKey ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={campaignThumbUrl(campaign)} alt="" className="h-full w-full object-cover" loading="lazy" />
      ) : (
        <div className="flex h-full w-full items-center justify-center">
          <Clapperboard className="h-8 w-8 text-white/75" aria-hidden />
        </div>
      )}
    </div>
  );
}

export function CampaignCard({ campaign, href }: { campaign: CampaignView; href: string }) {
  const enabled = campaign.rates.filter((r) => r.isEnabled);
  const topCpm = Math.max(0, ...enabled.map((r) => r.cpmRate));
  return (
    <Link
      href={href}
      className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-tremor-card transition hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-tremor-dropdown focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
    >
      <CampaignThumb campaign={campaign} />
      <div className="flex flex-1 flex-col p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <h3 className="line-clamp-2 font-semibold text-slate-900 group-hover:text-blue-600">{campaign.title}</h3>
          <ArrowUpRight className="h-4 w-4 shrink-0 text-slate-300 transition group-hover:text-blue-500" aria-hidden />
        </div>
        <p className="mt-1 text-tremor-label text-slate-500">
          Hingga <span className="tabular font-semibold text-slate-900">{formatIDR(topCpm)}</span> per 1.000 views
        </p>
        <div className="mt-2">
          <StatusBadge kind="settlementMode" value={campaign.settlementMode} />
        </div>

        <div className="mt-4 flex flex-wrap gap-1.5">
          {enabled.map((r) => (
            <span
              key={r.platform}
              className="tabular inline-flex items-center gap-1.5 rounded-tremor-small border border-slate-200 bg-slate-50 px-2 py-1 text-xs text-slate-700"
              title={PLATFORM_LABELS[r.platform]}
            >
              <PlatformIcon platform={r.platform} className="h-3.5 w-3.5" />
              {formatIDR(r.cpmRate)}
            </span>
          ))}
        </div>

        <div className="mt-auto pt-5">
          <div className="mb-1.5 flex justify-between text-tremor-label text-slate-500">
            <span>Terpakai {Math.round(campaign.budgetRatio * 100)}%</span>
            <span>
              Sisa <span className="tabular font-medium text-slate-700">{formatIDR(campaign.remainingBudget)}</span>
            </span>
          </div>
          <Progress value={campaign.budgetRatio} />
          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-tremor-label text-slate-500">
            <span className="inline-flex items-center gap-1">
              <Eye className="h-3.5 w-3.5" aria-hidden /> Min. {formatInt(campaign.minViewsThreshold)} views
            </span>
            {campaign.endDate ? (
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3.5 w-3.5" aria-hidden /> s/d {formatDate(campaign.endDate)}
              </span>
            ) : null}
          </div>
        </div>
      </div>
    </Link>
  );
}
