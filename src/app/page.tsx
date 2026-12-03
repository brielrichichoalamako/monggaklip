import Link from "next/link";
import { Benefits } from "@/components/landing/Benefits";
import { CampaignShowcase, type LandingCampaign } from "@/components/landing/CampaignShowcase";
import { Cta, Footer } from "@/components/landing/CtaFooter";
import { EarningsVisual } from "@/components/landing/EarningsVisual";
import { Faq } from "@/components/landing/Faq";
import { Hero } from "@/components/landing/Hero";
import { MobileCtaBar } from "@/components/landing/MobileCtaBar";
import { Navbar } from "@/components/landing/Navbar";
import { SectionHeader } from "@/components/landing/SectionHeader";
import { Steps } from "@/components/landing/Steps";
import { Button } from "@/components/ui/button";
import { PLATFORMS } from "@/lib/constants";
import { formatIDR, formatInt } from "@/lib/finance";
import { fillTokens, toBrandView } from "@/lib/siteContent/resolve";
import { formatCompact } from "@/lib/format";
import { getPublicStats, type PublicStats } from "@/services/analytics";
import { listOpenCampaigns, type CampaignView } from "@/services/campaigns";
import { getPlatformConfig } from "@/services/platformConfig";
import { getLandingContent } from "@/services/siteContent";

// Render dinamis di runtime agar build tidak bergantung pada koneksi DB container build
// dan landing page selalu menampilkan statistik & kampanye terbaru langsung dari MySQL 127.0.0.1.
export const dynamic = "force-dynamic";

export async function generateMetadata() {
  const { seo } = await getLandingContent();
  return { title: { absolute: seo.title }, description: seo.description };
}

async function loadData() {
  const [content, stats, campaigns, config] = await Promise.all([
    getLandingContent(),
    getPublicStats().catch((): PublicStats => ({ totalEarnings: 0, totalViews: 0, activeCampaigns: 0, clippers: 0 })),
    listOpenCampaigns(6).catch((): CampaignView[] => []),
    getPlatformConfig().catch(() => null),
  ]);
  return {
    content,
    stats,
    campaigns,
    minWithdraw: config ? Number(config.row.minWithdrawAmount) : null,
    adminFee: config ? Number(config.row.adminTransferFee) : null,
  };
}

export default async function HomePage() {
  const { content, stats, campaigns, minWithdraw, adminFee } = await loadData();
  const brand = toBrandView(content.brand);

  const topRates = PLATFORMS.map((platform) => {
    const rates = campaigns.flatMap((c) => c.rates.filter((r) => r.isEnabled && r.platform === platform).map((r) => r.cpmRate));
    return { platform, top: rates.length ? Math.max(...rates) : null };
  });
  const exampleCpm = Math.max(0, ...topRates.map((r) => r.top ?? 0)) || 15000;

  const landingCampaigns: LandingCampaign[] = campaigns.map((c) => ({
    id: c.id,
    title: c.title,
    thumbnailKey: c.thumbnailKey,
    updatedAt: c.updatedAt.toISOString(),
    totalBudget: c.totalBudget,
    usedBudget: c.usedBudget,
    remainingBudget: c.remainingBudget,
    budgetRatio: c.budgetRatio,
    minViewsThreshold: c.minViewsThreshold,
    endDate: c.endDate ? c.endDate.toISOString() : null,
    rates: c.rates.filter((r) => r.isEnabled).map((r) => ({ platform: r.platform, cpmRate: r.cpmRate })),
  }));

  const heroStats = {
    earnings: stats.totalEarnings > 0 ? `Rp ${formatCompact(stats.totalEarnings)}` : "Rp0",
    views: formatCompact(stats.totalViews),
    campaigns: formatInt(stats.activeCampaigns),
    clippers: formatInt(stats.clippers),
  };

  const faqTokens = {
    contoh_tarif: formatIDR(exampleCpm),
    contoh_hasil: formatIDR((100000 / 1000) * exampleCpm),
    min_tarik: formatIDR(minWithdraw ?? 0),
    biaya_transfer: formatIDR(adminFee ?? 0),
  };
  const faqItems = content.faq.items.map((f) => ({ q: f.q, a: fillTokens(f.a, faqTokens) }));

  return (
    <div className="min-h-dvh bg-white text-slate-900">
      <Navbar nav={content.nav} brand={brand} />
      <MobileCtaBar primary={content.nav.register} secondary={content.nav.login} />

      <main>
        <Hero content={content.hero} statLabels={content.stats} activeCampaigns={stats.activeCampaigns} stats={heroStats} />
        <Steps content={content.steps} />

        <section id="kampanye" className="scroll-mt-20 bg-slate-50">
          <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-24">
            <SectionHeader eyebrow={content.campaigns.eyebrow} title={content.campaigns.title} description={content.campaigns.description} />
            {landingCampaigns.length > 0 ? (
              <div className="mt-8 sm:mt-12">
                <CampaignShowcase campaigns={landingCampaigns} content={content.campaigns} />
                <div className="mt-8 text-center sm:mt-10">
                  <Button asChild variant="outline" size="lg" className="max-sm:w-full">
                    <Link href="/register">{content.campaigns.cta}</Link>
                  </Button>
                </div>
              </div>
            ) : (
              <div className="mx-auto mt-8 max-w-md rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-center sm:mt-12 sm:p-10">
                <p className="font-semibold text-slate-900">{content.campaigns.emptyTitle}</p>
                <p className="mt-1 text-sm text-slate-500">{content.campaigns.emptyBody}</p>
                <Button asChild className="mt-6">
                  <Link href="/register">{content.campaigns.emptyCta}</Link>
                </Button>
              </div>
            )}
          </div>
        </section>

        <EarningsVisual content={content.earnings} cpm={exampleCpm} rates={topRates} />
        <Benefits content={content.benefits} />
        <Faq content={content.faq} items={faqItems} />
        <Cta content={content.cta} />
      </main>

      <Footer content={content.footer} loginLabel={content.nav.login} brand={brand} />
      {/* Ruang agar bar CTA bawah (HP) tidak menutupi baris terakhir footer. */}
      <div className="h-[calc(4.5rem+env(safe-area-inset-bottom))] md:hidden" aria-hidden />
    </div>
  );
}
