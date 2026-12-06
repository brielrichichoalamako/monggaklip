import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { FilterTabs } from "@/components/ui/query-links";
import { CredentialsForm, type CredentialField, type CredentialGroup } from "@/components/admin/CredentialsForm";
import { CloseNowPanel, SettingsForm } from "@/components/admin/SettingsForm";
import { requireRole } from "@/lib/auth/session";
import { PLATFORMS, type ViewSyncMode } from "@/lib/constants";
import { getSecretStatus } from "@/lib/integrationSecrets";
import { getEffectiveQuotaUsed } from "@/lib/scrapePolicy";
import { ScrapingProviderCard } from "@/components/admin/ScrapingProviderCard";
import { getApifyUsage } from "@/services/scraper/apifyUsage";
import { getPlatformConfig } from "@/services/platformConfig";
import { previewPeriod } from "@/services/settlements";
import { cutoffTimestampOf, isClosablePeriod, periodKeyOf } from "@/lib/period";
import { formatDateTime } from "@/lib/format";
import type { CloseNowInitial } from "@/components/admin/SettingsForm";
import { pickParam, type SearchParams } from "@/lib/pagination";

export const metadata = { title: "Pengaturan" };

const SECRET_FIELDS: Omit<CredentialField, "configured">[] = [
  {
    key: "APIFY_TOKEN",
    label: "Token Apify",
    note: "Satu kunci untuk mengambil views dari TikTok, Instagram Reels, YouTube Shorts, dan Facebook Reels.",
  },
  { key: "BREVO_API_KEY", label: "Kunci API Brevo", note: "Email verifikasi dan notifikasi." },
  { key: "BREVO_SENDER_EMAIL", label: "Email pengirim", note: "Wajib agar email benar-benar terkirim.", type: "email", placeholder: "nama@domain.com" },
  { key: "BREVO_SENDER_NAME", label: "Nama pengirim", note: "Tampil sebagai pengirim. Kosong memakai Mongga Klip.", type: "text" },
  { key: "CRON_SECRET", label: "Kunci jadwal", note: "Rahasia untuk jadwal otomatis tutup buku dan pengecekan views. Minimal 16 karakter." },
];

const TAB_COPY = {
  pencairan: "Batas pencairan, biaya transfer, dan jadwal tutup buku.",
  views: "Mode pengecekan views, jatah harian, dan platform yang aktif.",
  kredensial: "Kunci server untuk Apify, email, dan jadwal. Nilai tidak pernah ditampilkan.",
} as const;

function credentialGroups(secrets: Record<CredentialField["key"], boolean>): CredentialGroup[] {
  const withStatus = (key: CredentialField["key"]) => {
    const field = SECRET_FIELDS.find((item) => item.key === key);
    if (!field) throw new Error(`Kredensial ${key} tidak dikenal`);
    return { ...field, configured: secrets[field.key] };
  };
  return [
    {
      title: "Pengecekan views",
      description: "Dipakai untuk membaca jumlah views dari video yang disetor.",
      fields: [withStatus("APIFY_TOKEN")],
    },
    {
      title: "Email",
      description: "Pengirim verifikasi akun dan notifikasi.",
      fields: [withStatus("BREVO_API_KEY"), withStatus("BREVO_SENDER_EMAIL"), withStatus("BREVO_SENDER_NAME")],
    },
    {
      title: "Jadwal otomatis",
      description: "Rahasia agar endpoint jadwal hanya bisa dipanggil oleh sistem.",
      fields: [withStatus("CRON_SECRET")],
    },
  ];
}

export default async function AdminSettingsPage({ searchParams }: { searchParams: SearchParams }) {
  await requireRole("ADMIN");
  const tab = pickParam(searchParams, "tab", ["views", "kredensial"] as const) ?? "pencairan";
  const cfg = tab === "kredensial" ? null : await getPlatformConfig();
  const now = new Date();
  const [secrets, usage, currentPreview] = await Promise.all([
    tab === "kredensial" ? getSecretStatus() : null,
    tab === "views" && cfg ? getApifyUsage() : null,
    tab === "pencairan" && cfg ? previewPeriod(periodKeyOf(now, cfg.row.cutoffDayOfMonth), 1, now) : null,
  ]);

  const initial = cfg
    ? {
        minWithdrawAmount: Number(cfg.row.minWithdrawAmount),
        adminTransferFee: Number(cfg.row.adminTransferFee),
        cutoffDayOfMonth: cfg.row.cutoffDayOfMonth,
        payoutDayOfMonth: cfg.row.payoutDayOfMonth,
        autoCutoffEnabled: cfg.row.autoCutoffEnabled,
        viewSyncMode: cfg.viewSyncMode,
        verificationMode: cfg.verificationMode,
        dailyScrapeQuota: cfg.row.dailyScrapeQuota,
        scrapeIntervalHours: cfg.row.scrapeIntervalHours,
        platforms: Object.fromEntries(
          PLATFORMS.map((p) => [p, { enabled: cfg.overrides[p]?.enabled !== false, syncMode: (cfg.overrides[p]?.syncMode ?? "") as ViewSyncMode | "" }]),
        ) as Record<(typeof PLATFORMS)[number], { enabled: boolean; syncMode: ViewSyncMode | "" }>,
      }
    : null;

  const closeNow: CloseNowInitial | null =
    cfg && currentPreview
      ? {
          periodKey: currentPreview.periodKey,
          label: currentPreview.label,
          amount: currentPreview.totalAmount,
          clippers: currentPreview.clipperCount,
          autoPayoutCount: currentPreview.autoPayoutCount,
          autoPayoutAmount: currentPreview.autoPayoutAmount,
          rolloverCount: currentPreview.rolloverCount,
          pendingReadings: currentPreview.pendingReadings,
          status: currentPreview.status,
          early: currentPreview.status !== "CLOSED" && !isClosablePeriod(currentPreview.periodKey, now, cfg.row.cutoffDayOfMonth),
          scheduledCutoffLabel: formatDateTime(cutoffTimestampOf(currentPreview.periodKey, cfg.row.cutoffDayOfMonth)),
        }
      : null;

  const dailyUsed =
    cfg && usage
      ? getEffectiveQuotaUsed({
          viewSyncMode: cfg.viewSyncMode,
          dailyScrapeQuota: cfg.row.dailyScrapeQuota,
          scrapeIntervalHours: cfg.row.scrapeIntervalHours,
          quotaUsedToday: cfg.row.quotaUsedToday,
          quotaResetAt: cfg.row.quotaResetAt,
        })
      : 0;

  return (
    <>
      <PageHeader title="Pengaturan platform" description={TAB_COPY[tab]} />
      <div className="mb-4 sm:mb-6">
        <FilterTabs
          basePath="/admin/settings"
          params={searchParams}
          param="tab"
          value={tab === "pencairan" ? undefined : tab}
          ariaLabel="Bagian pengaturan"
          options={[
            { value: undefined, label: "Pencairan" },
            { value: "views", label: "Views" },
            { value: "kredensial", label: "Kredensial" },
          ]}
        />
      </div>

      {tab === "pencairan" && initial && closeNow ? (
        <div className="grid items-start gap-4 sm:gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader
              title="Angka dan jadwal"
              description="Saldo yang mencapai batas minimal masuk antrean transfer saat tutup buku. Di bawah batas, saldo rollover ke periode berikutnya."
            />
            <CardBody>
              <SettingsForm section="payout" initial={initial} />
            </CardBody>
          </Card>
          <Card>
            <CardHeader title="Tutup buku periode ini" description="Mengunci pendapatan yang sudah tercatat dan menyiapkan antrean transfer." />
            <CardBody>
              <CloseNowPanel info={closeNow} />
            </CardBody>
          </Card>
        </div>
      ) : null}

      {tab === "views" && initial && cfg && usage ? (
        <div className="grid items-start gap-4 sm:gap-6 xl:grid-cols-3">
          <Card className="xl:col-span-2">
            <CardHeader
              title="Kebijakan pengecekan"
              description="Mode terjadwal membatasi jumlah pengecekan per hari. Mode khusus per platform mengganti mode global."
            />
            <CardBody>
              <SettingsForm section="views" initial={initial} />
            </CardBody>
          </Card>
          <ScrapingProviderCard usage={usage} dailyUsed={dailyUsed} dailyLimit={cfg.row.dailyScrapeQuota} />
        </div>
      ) : null}

      {tab === "kredensial" && secrets ? (
        <Card className="max-w-3xl">
          <CardHeader
            title="Kunci server"
            description="Daftar status saja. Form isi nilai baru terbuka lewat Perbarui atau Isi, satu kunci pada satu waktu."
          />
          <CredentialsForm groups={credentialGroups(secrets)} />
        </Card>
      ) : null}
    </>
  );
}
