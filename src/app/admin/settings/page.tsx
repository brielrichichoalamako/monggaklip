import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { CredentialsForm, type CredentialField } from "@/components/admin/CredentialsForm";
import { SettingsForm } from "@/components/admin/SettingsForm";
import { requireRole } from "@/lib/auth/session";
import { PLATFORMS, type ViewSyncMode } from "@/lib/constants";
import { getSecretStatus } from "@/lib/integrationSecrets";
import { getEffectiveQuotaUsed } from "@/lib/scrapePolicy";
import { ScrapingProviderCard } from "@/components/admin/ScrapingProviderCard";
import { getApifyUsage } from "@/services/scraper/apifyUsage";
import { getPlatformConfig } from "@/services/platformConfig";

export const metadata = { title: "Pengaturan" };

const SECRETS: Omit<CredentialField, "configured">[] = [
  {
    key: "APIFY_TOKEN",
    label: "Apify (sumber views)",
    note: "Satu kunci untuk mengambil views dari TikTok, Instagram Reels, dan YouTube Shorts. Didapat dari akun Apify Anda",
  },
  { key: "BREVO_API_KEY", label: "Brevo", note: "Email verifikasi & notifikasi" },
  { key: "BREVO_SENDER_EMAIL", label: "Email pengirim Brevo", note: "Wajib agar email benar-benar terkirim", type: "email", placeholder: "nama@domain.com" },
  { key: "BREVO_SENDER_NAME", label: "Nama pengirim Brevo", note: "Tampil sebagai pengirim. Kosong memakai Mongga Klip", type: "text" },
  { key: "CRON_SECRET", label: "Cron secret", note: "Kode rahasia untuk jadwal otomatis penarikan views. Minimal 16 karakter" },
];

export default async function AdminSettingsPage() {
  await requireRole("ADMIN");
  const [cfg, secrets, usage] = await Promise.all([getPlatformConfig(), getSecretStatus(), getApifyUsage()]);
  const dailyUsed = getEffectiveQuotaUsed({
    viewSyncMode: cfg.viewSyncMode,
    dailyScrapeQuota: cfg.row.dailyScrapeQuota,
    scrapeIntervalHours: cfg.row.scrapeIntervalHours,
    quotaUsedToday: cfg.row.quotaUsedToday,
    quotaResetAt: cfg.row.quotaResetAt,
  });
  const platforms = Object.fromEntries(
    PLATFORMS.map((p) => [p, { enabled: cfg.overrides[p]?.enabled !== false, syncMode: (cfg.overrides[p]?.syncMode ?? "") as ViewSyncMode | "" }]),
  ) as Record<(typeof PLATFORMS)[number], { enabled: boolean; syncMode: ViewSyncMode | "" }>;

  return (
    <>
      <PageHeader title="Pengaturan platform" description="Konfigurasi penarikan dana, sinkronisasi views, dan kredensial server." />
      <div className="grid gap-4 sm:gap-6 xl:grid-cols-3">
        <Card className="xl:col-span-2">
          <CardBody className="p-4 sm:p-6">
            <SettingsForm
              initial={{
                minWithdrawAmount: Number(cfg.row.minWithdrawAmount),
                adminTransferFee: Number(cfg.row.adminTransferFee),
                cutoffDayOfMonth: cfg.row.cutoffDayOfMonth,
                payoutDayOfMonth: cfg.row.payoutDayOfMonth,
                autoCutoffEnabled: cfg.row.autoCutoffEnabled,
                viewSyncMode: cfg.viewSyncMode,
                verificationMode: cfg.verificationMode,
                dailyScrapeQuota: cfg.row.dailyScrapeQuota,
                scrapeIntervalHours: cfg.row.scrapeIntervalHours,
                platforms,
              }}
            />
          </CardBody>
        </Card>
        <div className="space-y-4 sm:space-y-6">
          <ScrapingProviderCard usage={usage} dailyUsed={dailyUsed} dailyLimit={cfg.row.dailyScrapeQuota} />
          <Card className="h-fit">
            <CardHeader title="Kredensial server" description="Nilai tidak pernah ditampilkan. Isian di sini dipakai lebih dulu daripada .env. Kolom kosong tidak mengubah yang sudah tersimpan." />
            <CredentialsForm fields={SECRETS.map((field) => ({ ...field, configured: secrets[field.key] }))} />
          </Card>
        </div>
      </div>
    </>
  );
}
