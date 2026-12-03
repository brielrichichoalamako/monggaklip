import Link from "next/link";
import { ExternalLink, Gauge, KeyRound, ReceiptText, Rocket } from "lucide-react";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { formatInt } from "@/lib/finance";
import { formatDate } from "@/lib/format";
import { APIFY_LINKS, type ApifyUsage } from "@/services/scraper/apifyUsage";

const usd = (n: number) => `US$${n.toLocaleString("id-ID", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

function LinkButton({ href, icon, children, variant = "outline" }: { href: string; icon: React.ReactNode; children: React.ReactNode; variant?: "outline" | "default" }) {
  return (
    <Button asChild size="sm" variant={variant}>
      <a href={href} target="_blank" rel="noopener noreferrer">
        {icon}
        {children}
        <ExternalLink className="h-3 w-3 opacity-60" aria-hidden />
      </a>
    </Button>
  );
}

/** Jatah pengecekan views: jatah harian di aplikasi dan sisa kredit gratis/berbayar di penyedia (Apify), plus tautan ke penyedia. */
export function ScrapingProviderCard({
  usage,
  dailyUsed,
  dailyLimit,
}: {
  usage: ApifyUsage;
  dailyUsed: number;
  dailyLimit: number;
}) {
  return (
    <Card id="penyedia" className="h-fit scroll-mt-24">
      <CardHeader title="Penyedia pengecekan views" description="Views diambil lewat Apify. Paket gratis Apify memberi kredit bulanan yang cukup untuk mencoba." />
      <CardBody className="space-y-5">
        <div>
          <div className="flex items-baseline justify-between gap-2">
            <p className="text-tremor-default font-medium text-slate-900">Pengecekan hari ini</p>
            <p className="tabular text-tremor-default text-slate-600">
              {formatInt(dailyUsed)} / {formatInt(dailyLimit)} video
            </p>
          </div>
          <Progress className="mt-2" value={dailyLimit > 0 ? Math.min(1, dailyUsed / dailyLimit) : 0} />
          <p className="mt-1.5 text-tremor-label text-slate-500">
            Hanya informasi pemakaian harian (tidak membatasi). Jika lebih dari {formatInt(dailyLimit)} video, pengecekan otomatis tetap berjalan selama kredit Apify mencukupi.
          </p>
        </div>

        <div>
          <p className="text-tremor-default font-medium text-slate-900">Kredit Apify bulan ini</p>
          {usage.status === "OK" ? (
            <>
              <div className="mt-1 flex items-baseline justify-between gap-2">
                <p className="tabular text-xl font-semibold text-slate-900">{usd(Math.max(0, usage.limitUsd - usage.usedUsd))}</p>
                <p className="tabular text-tremor-label text-slate-500">
                  terpakai {usd(usage.usedUsd)} dari {usd(usage.limitUsd)}
                </p>
              </div>
              <Progress className="mt-2" value={usage.limitUsd > 0 ? usage.usedUsd / usage.limitUsd : 1} />
              <p className="mt-1.5 text-tremor-label text-slate-500">
                Sisa kredit{usage.cycleEndsAt ? `, diperbarui ${formatDate(usage.cycleEndsAt)}` : ""}. Jika habis, pengecekan otomatis berhenti dan views bisa diisi manual.
              </p>
            </>
          ) : (
            <p className="mt-1 text-tremor-default text-slate-500">
              {usage.status === "NO_TOKEN" ? (
                <>
                  Token Apify belum diisi. Isi di{" "}
                  <Link href="/admin/settings?tab=kredensial" className="font-medium text-blue-700 underline underline-offset-2">
                    Kredensial
                  </Link>
                  , lalu sisa kredit akan tampil di sini.
                </>
              ) : usage.status === "REJECTED" ? (
                <>
                  Token Apify ditolak. Periksa token di{" "}
                  <Link href="/admin/settings?tab=kredensial" className="font-medium text-blue-700 underline underline-offset-2">
                    Kredensial
                  </Link>
                  .
                </>
              ) : (
                "Sisa kredit belum bisa dibaca saat ini. Cek langsung di akun Apify."
              )}
            </p>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          <LinkButton href={APIFY_LINKS.console} icon={<Rocket className="h-3.5 w-3.5" aria-hidden />} variant="default">
            Buka Apify
          </LinkButton>
          <LinkButton href={APIFY_LINKS.usage} icon={<Gauge className="h-3.5 w-3.5" aria-hidden />}>
            Lihat pemakaian
          </LinkButton>
          <LinkButton href={APIFY_LINKS.plan} icon={<ReceiptText className="h-3.5 w-3.5" aria-hidden />}>
            Tambah kredit
          </LinkButton>
          <LinkButton href={APIFY_LINKS.token} icon={<KeyRound className="h-3.5 w-3.5" aria-hidden />}>
            Ambil token
          </LinkButton>
        </div>
      </CardBody>
    </Card>
  );
}
