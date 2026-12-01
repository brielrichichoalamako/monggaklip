"use client";

import { useState } from "react";
import Link from "next/link";
import { ExternalLink, Lightbulb } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { formatInt } from "@/lib/finance";
import { PLATFORM_LABELS, SUBMISSION_STATUS_LABELS, type Platform, type SubmissionStatus } from "@/lib/constants";
import { LOG_CODE_INFO, type LogCode } from "@/lib/scrapeLogInfo";

export type LogRowData = {
  id: string;
  platform: string;
  success: boolean;
  code: LogCode | null;
  /** Pesan tanpa awalan kode. */
  detail: string;
  message: string | null;
  quotaCost: number;
  /** Sudah diformat di server supaya tidak beda antara server dan browser. */
  relative: string;
  absolute: string;
  target: {
    videoUrl: string;
    videoLabel: string;
    videoPlatformId: string;
    submissionStatus: string;
    currentViews: number;
    clipperName: string;
    username: string;
    campaignId: string;
    campaignTitle: string;
  } | null;
};

const platformLabel = (p: string) => PLATFORM_LABELS[p as Platform] ?? p;

export function ScrapeLogList({ logs }: { logs: LogRowData[] }) {
  const [open, setOpen] = useState<LogRowData | null>(null);
  const info = open?.code ? LOG_CODE_INFO[open.code] : null;

  return (
    <>
      <ul className="divide-y divide-slate-100">
        {logs.map((l) => {
          const codeInfo = l.code ? LOG_CODE_INFO[l.code] : null;
          return (
            <li key={l.id} className="flex items-start gap-3 px-4 py-3 sm:px-5">
              <span
                className={l.success ? "mt-1.5 h-2 w-2 shrink-0 rounded-full bg-emerald-500" : "mt-1.5 h-2 w-2 shrink-0 rounded-full bg-red-500"}
                aria-hidden
              />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <p className="text-tremor-default text-slate-900">
                    {platformLabel(l.platform)} · {l.success ? "Berhasil" : "Gagal"}
                  </p>
                  {codeInfo ? <Badge color={codeInfo.color}>{codeInfo.label}</Badge> : null}
                </div>
                {l.target ? (
                  <p className="truncate text-tremor-label text-slate-500">
                    {l.target.videoLabel} · {l.target.clipperName}
                  </p>
                ) : null}
                {l.detail ? <p className={l.success ? "truncate text-tremor-label text-slate-500" : "truncate text-tremor-label text-red-600"}>{l.detail}</p> : null}
              </div>
              <div className="flex shrink-0 flex-col items-end gap-1">
                <span className="whitespace-nowrap text-tremor-label text-slate-500">{l.relative}</span>
                <Button size="sm" variant="outline" onClick={() => setOpen(l)}>
                  Detail
                </Button>
              </div>
            </li>
          );
        })}
      </ul>

      <Dialog
        open={open !== null}
        onOpenChange={(next) => !next && setOpen(null)}
        title="Detail log scraper"
        description={open ? open.absolute : undefined}
        size="lg"
        footer={
          open ? (
            <>
              {open.target ? (
                <>
                  <Button variant="outline" asChild>
                    <a href={open.target.videoUrl} target="_blank" rel="noopener noreferrer">
                      <ExternalLink className="h-3.5 w-3.5" aria-hidden /> Buka video
                    </a>
                  </Button>
                  <Button variant="outline" asChild>
                    <Link href={`/admin/views?q=${encodeURIComponent(open.target.videoPlatformId)}`}>Lihat di Verifikasi views</Link>
                  </Button>
                </>
              ) : null}
              <Button onClick={() => setOpen(null)}>Tutup</Button>
            </>
          ) : null
        }
      >
        {open ? (
          <div className="space-y-4 text-tremor-default">
            <dl className="grid gap-3 sm:grid-cols-3">
              <div>
                <dt className="text-tremor-label text-slate-500">Platform</dt>
                <dd className="font-medium text-slate-900">{platformLabel(open.platform)}</dd>
              </div>
              <div>
                <dt className="text-tremor-label text-slate-500">Hasil</dt>
                <dd className="font-medium text-slate-900">{open.success ? "Berhasil" : "Gagal"}</dd>
              </div>
              <div>
                <dt className="text-tremor-label text-slate-500">Kuota terpakai</dt>
                <dd className="tabular font-medium text-slate-900">{open.quotaCost}</dd>
              </div>
            </dl>

            {open.target ? (
              <div className="rounded-tremor-default border border-slate-200 bg-slate-50 p-3">
                <p className="text-tremor-label font-medium uppercase tracking-wide text-slate-500">Video yang di-scrape</p>
                <p className="mt-1 break-all font-medium text-slate-900">{open.target.videoUrl}</p>
                <p className="mt-1 text-tremor-label text-slate-600">
                  {open.target.clipperName} (@{open.target.username}) · {open.target.campaignTitle}
                </p>
                <p className="tabular text-tremor-label text-slate-600">
                  Views tercatat {formatInt(open.target.currentViews)} · Setoran{" "}
                  {SUBMISSION_STATUS_LABELS[open.target.submissionStatus as SubmissionStatus] ?? open.target.submissionStatus}
                </p>
              </div>
            ) : (
              <p className="text-tremor-label text-slate-500">Setoran yang di-scrape sudah tidak ada.</p>
            )}

            {open.message ? (
              <div>
                <p className="text-tremor-label font-medium uppercase tracking-wide text-slate-500">Pesan lengkap</p>
                <pre className="mt-1 whitespace-pre-wrap break-words rounded-tremor-default bg-slate-900 p-3 text-xs text-slate-100">{open.message}</pre>
              </div>
            ) : null}

            <div className="rounded-tremor-default border border-blue-200 bg-blue-50/60 p-3">
              <div className="flex items-center gap-2">
                <Lightbulb className="h-4 w-4 text-blue-600" aria-hidden />
                <p className="font-medium text-slate-900">{info ? `Rekomendasi: ${info.label}` : "Rekomendasi"}</p>
              </div>
              {info ? (
                <>
                  <p className="mt-1.5 text-slate-700">{info.explanation}</p>
                  <ol className="mt-2 list-decimal space-y-1 pl-5 text-slate-700">
                    {info.steps.map((step) => (
                      <li key={step}>{step}</li>
                    ))}
                  </ol>
                </>
              ) : (
                <p className="mt-1.5 text-slate-700">
                  {open.success
                    ? "Views berhasil diambil. Tidak perlu tindakan."
                    : "Jenis error ini belum dikenali. Baca pesan lengkap di atas, lalu cek log server."}
                </p>
              )}
            </div>
          </div>
        ) : null}
      </Dialog>
    </>
  );
}
