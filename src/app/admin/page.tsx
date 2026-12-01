import Link from "next/link";
import { ArrowRight, BadgeCheck, Banknote, Film, Megaphone, Plus, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { KpiCard } from "@/components/ui/kpi-card";
import { PageHeader } from "@/components/ui/page-header";
import { Progress } from "@/components/ui/progress";
import { EmptyState } from "@/components/ui/empty-state";
import { Donut, RankList, TrendChart } from "@/components/charts";
import { formatIDR, formatInt } from "@/lib/finance";
import { formatCompact } from "@/lib/format";
import { PLATFORM_LABELS } from "@/lib/constants";
import { requireRole } from "@/lib/auth/session";
import { getAdminOverview, getDailySeries, getPlatformBreakdown, getTopCampaigns, getTopClippers } from "@/services/analytics";

export const metadata = { title: "Ringkasan Admin" };

export default async function AdminOverviewPage() {
  await requireRole("ADMIN");
  const [o, series, platforms, topCampaigns, topClippers] = await Promise.all([
    getAdminOverview(),
    getDailySeries(30),
    getPlatformBreakdown(),
    getTopCampaigns(5),
    getTopClippers(5),
  ]);

  const earned30 = series.reduce((a, p) => a + p.Pendapatan, 0);
  const views30 = series.reduce((a, p) => a + p.Views, 0);
  const budgetRatio = o.budgetTotal > 0 ? o.budgetUsed / o.budgetTotal : 0;

  const tasks = [
    { label: "Setoran menunggu review", count: o.pendingSubmissions, href: "/admin/submissions?status=PENDING_REVIEW", icon: Film },
    { label: "Akun sosmed menunggu verifikasi", count: o.pendingSocialAccounts, href: "/admin/social-accounts?status=PENDING", icon: BadgeCheck },
    { label: "Pencairan menunggu transfer", count: o.pendingPayoutCount, href: "/admin/payouts?status=PENDING", icon: Wallet },
  ];

  return (
    <>
      <PageHeader
        title="Ringkasan"
        description="Pantau budget kampanye, performa views, dan antrian kerja admin."
        actions={
          <Button asChild>
            <Link href="/admin/campaigns/new">
              <Plus className="h-4 w-4" aria-hidden /> Kampanye baru
            </Link>
          </Button>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-4">
        <KpiCard
          label="Budget terpakai"
          value={formatIDR(o.budgetUsed)}
          hint={`dari ${formatIDR(o.budgetTotal)} · ${o.activeCampaigns} kampanye aktif`}
          icon={<Megaphone className="h-4 w-4" />}
          footer={<Progress value={budgetRatio} />}
          href="/admin/campaigns"
        />
        <KpiCard
          label="Saldo clipper (belum ditarik)"
          value={formatIDR(o.clipperBalance)}
          hint={`${formatInt(o.activeClippers)} clipper aktif`}
          icon={<Banknote className="h-4 w-4" />}
          tone="emerald"
          href="/admin/clippers"
        />
        <KpiCard
          label="Pencairan menunggu"
          value={formatIDR(o.pendingPayoutAmount)}
          hint={`${o.pendingPayoutCount} permintaan · total dicairkan ${formatIDR(o.totalPaidOut)}`}
          icon={<Wallet className="h-4 w-4" />}
          tone="amber"
          href="/admin/payouts?status=PENDING"
        />
        <KpiCard
          label="Total views terverifikasi"
          value={formatCompact(o.totalViews)}
          hint={`${o.pendingSubmissions} setoran menunggu review`}
          icon={<Film className="h-4 w-4" />}
          tone="violet"
          href="/admin/views"
        />
      </div>

      <div className="mt-5 grid gap-4 sm:mt-6 sm:gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardHeader title="Pendapatan clipper" description="Akumulasi dari views terbayar, 30 hari terakhir" />
          <CardBody>
            <div className="mb-4 flex flex-wrap gap-x-8 gap-y-3">
              <div>
                <p className="text-tremor-label text-slate-500">Pendapatan 30 hari</p>
                <p className="tabular text-xl font-semibold text-slate-900">{formatIDR(earned30)}</p>
              </div>
              <div>
                <p className="text-tremor-label text-slate-500">Views terbayar 30 hari</p>
                <p className="tabular text-xl font-semibold text-slate-900">{formatInt(views30)}</p>
              </div>
            </div>
            <TrendChart data={series} categories={["Pendapatan"]} format="money" className="h-44 sm:h-56" />
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Views per platform" description="Setoran disetujui" />
          <CardBody>
            <Donut data={platforms.map((p) => ({ name: PLATFORM_LABELS[p.platform], value: p.views }))} />
            <ul className="mt-5 divide-y divide-slate-100 text-tremor-default">
              {platforms.map((p) => (
                <li key={p.platform} className="flex items-center justify-between py-2">
                  <span className="text-slate-600">{PLATFORM_LABELS[p.platform]}</span>
                  <span className="tabular font-medium text-slate-900">{formatIDR(p.earned)}</span>
                </li>
              ))}
            </ul>
          </CardBody>
        </Card>
      </div>

      <div className="mt-4 grid gap-4 sm:mt-6 sm:gap-6 lg:grid-cols-3">
        <Card>
          <CardHeader title="Antrian tugas" description="Yang perlu ditindaklanjuti" />
          <ul className="divide-y divide-slate-100">
            {tasks.map((t) => (
              <li key={t.href}>
                <Link href={t.href} className="flex items-center gap-3 px-4 py-4 transition hover:bg-slate-50 active:bg-slate-50 sm:px-5 sm:py-3.5">
                  <span
                    className={
                      t.count > 0
                        ? "flex h-8 w-8 items-center justify-center rounded-lg bg-amber-50 text-amber-700"
                        : "flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-500"
                    }
                  >
                    <t.icon className="h-4 w-4" aria-hidden />
                  </span>
                  <span className="flex-1 text-sm text-slate-700">{t.label}</span>
                  <span
                    className={
                      t.count > 0
                        ? "tabular min-w-5 rounded-full bg-amber-500 px-1.5 py-0.5 text-center text-[11px] font-semibold text-white"
                        : "tabular min-w-5 rounded-full bg-slate-100 px-1.5 py-0.5 text-center text-[11px] font-medium text-slate-500"
                    }
                  >
                    {t.count}
                  </span>
                  <ArrowRight className="h-4 w-4 text-slate-300" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </Card>

        <Card>
          <CardHeader title="Kampanye teratas" description="Berdasarkan total views" />
          <CardBody>
            {topCampaigns.length ? (
              <RankList data={topCampaigns.map((c) => ({ name: c.title, value: c.views, href: `/admin/campaigns/${c.id}` }))} />
            ) : (
              <EmptyState title="Belum ada data views" className="py-6" />
            )}
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Clipper teratas" description="Berdasarkan pendapatan" />
          <CardBody>
            {topClippers.length ? (
              <RankList data={topClippers.map((c) => ({ name: c.name, value: c.earned }))} format="money" color="emerald" />
            ) : (
              <EmptyState title="Belum ada pendapatan" className="py-6" />
            )}
          </CardBody>
        </Card>
      </div>
    </>
  );
}
