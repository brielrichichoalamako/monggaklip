import Link from "next/link";
import { ArrowRight, Banknote, CheckCircle2, Circle, Eye, Film, Megaphone, TrendingUp, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardHeader } from "@/components/ui/card";
import { KpiCard } from "@/components/ui/kpi-card";
import { PageHeader } from "@/components/ui/page-header";
import { EmptyState } from "@/components/ui/empty-state";
import { PlatformIcon } from "@/components/ui/brand";
import { CampaignCard } from "@/components/campaign/CampaignCard";
import { PerformanceChartCard } from "@/components/analytics/PerformanceView";
import { requireRole } from "@/lib/auth/session";
import { formatIDR, formatInt } from "@/lib/finance";
import { shortUrl } from "@/lib/format";
import { TERMS } from "@/lib/constants";
import { cn } from "@/lib/utils";
import { getClipperStats, getPerformance } from "@/services/analytics";
import { listOpenCampaigns } from "@/services/campaigns";
import { getOnboardingStatus } from "@/services/clippers";
import { getWalletSummary } from "@/services/wallet";

export const metadata = { title: "Dashboard" };

export default async function ClipperDashboardPage() {
  const user = await requireRole("CLIPPER");
  const [wallet, stats, performance, onboarding, campaigns] = await Promise.all([
    getWalletSummary(user.id),
    getClipperStats(user.id),
    getPerformance({ clipperId: user.id, range: "30d" }),
    getOnboardingStatus(user.id),
    listOpenCampaigns(3),
  ]);

  const earned30 = performance.totals.earned;
  const accrued = performance.totals.accrued;
  const steps = [
    {
      done: onboarding.hasBankAccount,
      title: "Isi data rekening",
      desc: "Tujuan transfer saat Anda menarik saldo.",
      href: "/dashboard/settings#rekening",
    },
    {
      done: onboarding.verifiedAccounts > 0,
      title: "Verifikasi akun sosial media",
      desc:
        onboarding.pendingAccounts > 0 && onboarding.verifiedAccounts === 0
          ? "Menunggu admin memeriksa kode di bio Anda."
          : "Tambahkan akun TikTok, Instagram, YouTube, atau Facebook.",
      href: "/dashboard/settings#akun-sosmed",
    },
    {
      done: onboarding.submissionCount > 0,
      title: "Setor video pertama",
      desc: "Pilih kampanye, unduh bahan, edit, unggah, lalu setor link.",
      href: "/dashboard/campaigns",
    },
  ];
  const doneCount = steps.filter((s) => s.done).length;
  const approved = stats.byStatus.APPROVED ?? 0;
  const pending = stats.byStatus.PENDING_REVIEW ?? 0;

  return (
    <>
      <PageHeader
        title={`Halo, ${user.name.split(" ")[0]}`}
        description="Pantau views, pendapatan, dan saldo Anda di sini."
        actions={
          <Button asChild>
            <Link href="/dashboard/campaigns">
              <Megaphone className="h-4 w-4" aria-hidden /> Cari kampanye
            </Link>
          </Button>
        }
      />

      {doneCount < steps.length ? (
        <Card className="mb-5 sm:mb-6">
          <CardHeader title="Mulai menghasilkan" description={`${doneCount} dari ${steps.length} langkah selesai`} />
          <ol className="grid divide-y divide-slate-100 md:grid-cols-3 md:divide-x md:divide-y-0">
            {steps.map((s, i) => (
              <li key={s.title}>
                <Link href={s.href} className="flex h-full gap-3 px-4 py-3.5 transition hover:bg-slate-50 active:bg-slate-50 sm:px-5 sm:py-4">
                  {s.done ? (
                    <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-500" aria-hidden />
                  ) : (
                    <Circle className="mt-0.5 h-5 w-5 shrink-0 text-slate-300" aria-hidden />
                  )}
                  <div>
                    <p className={cn("text-sm font-medium", s.done ? "text-slate-400" : "text-slate-900")}>
                      {i + 1}. {s.title}
                    </p>
                    <p className="mt-0.5 text-tremor-label text-slate-500">{s.desc}</p>
                  </div>
                </Link>
              </li>
            ))}
          </ol>
        </Card>
      ) : null}

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <KpiCard
          className="col-span-2 xl:col-span-1"
          label="Saldo tersedia"
          value={formatIDR(wallet.balance)}
          hint={
            wallet.pendingPayout
              ? `${formatIDR(wallet.pendingPayout.amountRequested)} sedang menunggu transfer admin`
              : accrued > 0
                ? `+${formatIDR(accrued)} ${TERMS.accrued.toLowerCase()}`
                : "Siap ditarik"
          }
          icon={<Wallet className="h-4 w-4" />}
          tone="emerald"
          href="/dashboard/wallet"
        />
        <KpiCard label="Total pendapatan" value={formatIDR(wallet.totalEarned)} hint={`${formatIDR(earned30)} dalam 30 hari`} icon={<TrendingUp className="h-4 w-4" />} />
        <KpiCard
          label="Total views"
          value={formatInt(stats.totalViews)}
          hint={`${formatInt(performance.totals.campaignsJoined)} kampanye diikuti`}
          icon={<Eye className="h-4 w-4" />}
          tone="violet"
          href="/dashboard/performa"
        />
        <KpiCard
          label="Video aktif"
          value={formatInt(approved)}
          hint={pending ? `${pending} menunggu review` : "Views dipantau otomatis"}
          icon={<Film className="h-4 w-4" />}
          tone="amber"
          href="/dashboard/submissions"
        />
      </div>

      <div className="mt-5 grid gap-4 sm:mt-6 sm:gap-6 xl:grid-cols-3">
        <div className="xl:col-span-2">
          <PerformanceChartCard
            data={performance}
            title="Views dan pendapatan, 30 hari"
            action={
              <Link href="/dashboard/performa" className="inline-flex items-center gap-1 text-tremor-label font-medium text-blue-600 hover:underline">
                Lihat performa <ArrowRight className="h-3.5 w-3.5" aria-hidden />
              </Link>
            }
          />
        </div>
        <Card>
          <CardHeader
            title="Video terbaik"
            action={
              <Link href="/dashboard/submissions" className="text-tremor-label font-medium text-blue-600 hover:underline">
                Semua
              </Link>
            }
          />
          {stats.topSubmissions.length === 0 ? (
            <EmptyState title="Belum ada video disetujui" description="Setor video pertama Anda dari halaman kampanye." className="py-10" />
          ) : (
            <ul className="divide-y divide-slate-100">
              {stats.topSubmissions.map((s) => (
                <li key={s.id} className="flex items-center gap-3 px-4 py-3 sm:px-5">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-tremor-small bg-slate-100 text-slate-600">
                    <PlatformIcon platform={s.platform} className="h-3.5 w-3.5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <a href={s.videoUrl} target="_blank" rel="noopener noreferrer" className="block truncate text-tremor-default font-medium text-slate-900 hover:text-blue-600">
                      {shortUrl(s.videoUrl, 30)}
                    </a>
                    <p className="truncate text-tremor-label text-slate-500">{s.campaign.title}</p>
                  </div>
                  <div className="text-right">
                    <p className="tabular text-tremor-default font-semibold text-slate-900">{formatInt(s.currentViews)}</p>
                    <p className="tabular text-tremor-label text-emerald-700">{formatIDR(s.totalEarned)}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <div className="mt-6 sm:mt-8">
        <div className="mb-3 flex items-center justify-between sm:mb-4">
          <h2 className="text-tremor-title font-semibold text-slate-900">Kampanye terbaru</h2>
          <Link href="/dashboard/campaigns" className="inline-flex items-center gap-1 text-tremor-default font-medium text-blue-600 hover:underline">
            Lihat semua <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        </div>
        {campaigns.length === 0 ? (
          <Card>
            <EmptyState title="Belum ada kampanye aktif" description="Kampanye baru akan muncul di sini." icon={<Banknote className="h-5 w-5" />} />
          </Card>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 sm:gap-5 xl:grid-cols-3">
            {campaigns.map((c) => (
              <CampaignCard key={c.id} campaign={c} href={`/dashboard/campaigns/${c.id}`} />
            ))}
          </div>
        )}
      </div>
    </>
  );
}
