"use client";

import { useState } from "react";
import { Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, PrefixInput, Select } from "@/components/ui/form";
import { PlatformIcon } from "@/components/ui/brand";
import { useApiAction } from "@/components/ui/use-api-action";
import { postJson } from "@/lib/client/api";
import { formatIDR } from "@/lib/finance";
import {
  PLATFORM_LABELS,
  PLATFORMS,
  SCRAPER_SOURCE_LABELS,
  VERIFICATION_MODE_LABELS,
  VERIFICATION_MODES,
  VIEW_SYNC_MODE_LABELS,
  VIEW_SYNC_MODES,
  type Platform,
  type VerificationMode,
  type ViewSyncMode,
} from "@/lib/constants";

export type SettingsInitial = {
  minWithdrawAmount: number;
  adminTransferFee: number;
  viewSyncMode: ViewSyncMode;
  verificationMode: VerificationMode;
  dailyScrapeQuota: number;
  scrapeIntervalHours: number;
  platforms: Record<Platform, { enabled: boolean; syncMode: ViewSyncMode | "" }>;
};

const digits = (v: string) => v.replace(/[^\d]/g, "");

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-tremor-label text-slate-500">{label}</dt>
      <dd className="mt-0.5 text-tremor-default font-medium text-slate-900">{value}</dd>
    </div>
  );
}

function viewWindowLabel(mode: ViewSyncMode, hours: number) {
  if (mode === "MANUAL") return "Input manual oleh admin";
  return `Otomatis, setiap ${hours} jam`;
}

export function SettingsForm({ initial }: { initial: SettingsInitial }) {
  const { pending, run } = useApiAction();
  const [editing, setEditing] = useState(false);
  const [v, setV] = useState({
    minWithdrawAmount: String(initial.minWithdrawAmount),
    adminTransferFee: String(initial.adminTransferFee),
    viewSyncMode: initial.viewSyncMode,
    verificationMode: initial.verificationMode,
    dailyScrapeQuota: String(initial.dailyScrapeQuota),
    scrapeIntervalHours: String(initial.scrapeIntervalHours),
  });
  const [platforms, setPlatforms] = useState(initial.platforms);

  function open() {
    setV({
      minWithdrawAmount: String(initial.minWithdrawAmount),
      adminTransferFee: String(initial.adminTransferFee),
      viewSyncMode: initial.viewSyncMode,
      verificationMode: initial.verificationMode,
      dailyScrapeQuota: String(initial.dailyScrapeQuota),
      scrapeIntervalHours: String(initial.scrapeIntervalHours),
    });
    setPlatforms(initial.platforms);
    setEditing(true);
  }

  if (!editing) {
    return (
      <div>
        <dl className="grid gap-4 sm:grid-cols-2">
          <Detail label="Minimal penarikan" value={formatIDR(initial.minWithdrawAmount)} />
          <Detail label="Biaya admin transfer" value={formatIDR(initial.adminTransferFee)} />
          <Detail label="Mode views" value={VIEW_SYNC_MODE_LABELS[initial.viewSyncMode]} />
          <Detail label="Masa hitung views" value={viewWindowLabel(initial.viewSyncMode, initial.scrapeIntervalHours)} />
          <Detail label="Verifikasi akun sosmed" value={VERIFICATION_MODE_LABELS[initial.verificationMode]} />
          <Detail label="Kuota scrape per hari" value={String(initial.dailyScrapeQuota)} />
        </dl>
        <ul className="mt-4 divide-y divide-slate-100 rounded-tremor-default border border-slate-200">
          {PLATFORMS.map((p) => (
            <li key={p} className="flex items-center justify-between gap-3 px-4 py-3">
              <span className="inline-flex items-center gap-2 text-tremor-default font-medium text-slate-900">
                <PlatformIcon platform={p} className="text-slate-600" />
                {PLATFORM_LABELS[p]}
              </span>
              <span className="text-right text-tremor-label text-slate-500">
                {SCRAPER_SOURCE_LABELS[p]}
                {" · "}
                {initial.platforms[p].enabled ? "Aktif" : "Nonaktif"}
                {" · "}
                {initial.platforms[p].syncMode ? VIEW_SYNC_MODE_LABELS[initial.platforms[p].syncMode] : "Ikuti mode global"}
              </span>
            </li>
          ))}
        </ul>
        <div className="mt-4 flex justify-end">
          <Button type="button" size="sm" variant="outline" onClick={open}>
            <Pencil className="h-3.5 w-3.5" aria-hidden /> Edit
          </Button>
        </div>
      </div>
    );
  }

  return (
    <form
      className="space-y-6 sm:space-y-8"
      onSubmit={(e) => {
        e.preventDefault();
        void run(() =>
          postJson("/api/admin/settings", {
            ...v,
            platformOverrides: Object.fromEntries(
              PLATFORMS.map((p) => [p, { enabled: platforms[p].enabled, syncMode: platforms[p].syncMode || undefined }]),
            ),
          }),
        ).then((ok) => {
          if (ok) setEditing(false);
        });
      }}
    >
      <section className="grid gap-5 lg:grid-cols-3">
        <div>
          <h3 className="text-tremor-default font-semibold text-slate-900">Penarikan dana</h3>
          <p className="mt-1 text-tremor-label text-slate-500">Berlaku untuk permintaan penarikan berikutnya.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:col-span-2">
          <Field label="Minimal penarikan" htmlFor="minw">
            <PrefixInput id="minw" prefix="Rp" inputMode="numeric" value={v.minWithdrawAmount} onChange={(e) => setV({ ...v, minWithdrawAmount: digits(e.target.value) })} />
          </Field>
          <Field label="Biaya admin transfer" htmlFor="fee" hint="Dipotong dari jumlah yang ditarik.">
            <PrefixInput id="fee" prefix="Rp" inputMode="numeric" value={v.adminTransferFee} onChange={(e) => setV({ ...v, adminTransferFee: digits(e.target.value) })} />
          </Field>
        </div>
      </section>

      <hr className="border-slate-100" />

      <section className="grid gap-5 lg:grid-cols-3">
        <div>
          <h3 className="text-tremor-default font-semibold text-slate-900">Sinkronisasi views</h3>
          <p className="mt-1 text-tremor-label text-slate-500">Hybrid memakai kuota harian dan interval agar biaya API terkendali.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:col-span-2">
          <Field label="Mode global" htmlFor="sync">
            <Select id="sync" value={v.viewSyncMode} onChange={(e) => setV({ ...v, viewSyncMode: e.target.value as ViewSyncMode })}>
              {VIEW_SYNC_MODES.map((m) => (
                <option key={m} value={m}>
                  {VIEW_SYNC_MODE_LABELS[m]}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Verifikasi akun sosmed" htmlFor="verif" hint="Mode otomatis butuh scraper bio (belum tersedia).">
            <Select id="verif" value={v.verificationMode} onChange={(e) => setV({ ...v, verificationMode: e.target.value as VerificationMode })}>
              {VERIFICATION_MODES.map((m) => (
                <option key={m} value={m} disabled={m === "AUTO"}>
                  {VERIFICATION_MODE_LABELS[m]}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Kuota scrape per hari" htmlFor="quota">
            <Input id="quota" inputMode="numeric" className="tabular" value={v.dailyScrapeQuota} onChange={(e) => setV({ ...v, dailyScrapeQuota: digits(e.target.value) })} />
          </Field>
          <Field label="Masa hitung views (jam)" htmlFor="interval" hint="Views diambil otomatis setiap interval ini. Mode manual melewati jadwal.">
            <Input id="interval" inputMode="numeric" className="tabular" value={v.scrapeIntervalHours} onChange={(e) => setV({ ...v, scrapeIntervalHours: digits(e.target.value) })} />
          </Field>
        </div>
      </section>

      <hr className="border-slate-100" />

      <section className="grid gap-5 lg:grid-cols-3">
        <div>
          <h3 className="text-tremor-default font-semibold text-slate-900">Platform</h3>
          <p className="mt-1 text-tremor-label text-slate-500">Nonaktifkan platform untuk menghentikan scrape. Mode khusus menimpa mode global.</p>
        </div>
        <div className="divide-y divide-slate-100 rounded-tremor-default border border-slate-200 lg:col-span-2">
          {PLATFORMS.map((p) => (
            <div key={p} className="flex flex-wrap items-center gap-4 px-4 py-3">
              <label className="flex min-w-[180px] flex-1 cursor-pointer items-center gap-3">
                <input
                  type="checkbox"
                  checked={platforms[p].enabled}
                  onChange={(e) => setPlatforms({ ...platforms, [p]: { ...platforms[p], enabled: e.target.checked } })}
                  className="h-5 w-5 rounded border-slate-300 text-blue-600 focus:ring-blue-500 sm:h-4 sm:w-4"
                />
                <PlatformIcon platform={p} className="text-slate-600" />
                <span className="min-w-0">
                  <span className="block text-tremor-default font-medium text-slate-900">{PLATFORM_LABELS[p]}</span>
                  <span className="block text-tremor-label text-slate-500">{SCRAPER_SOURCE_LABELS[p]}</span>
                </span>
              </label>
              <div className="w-full sm:w-56">
                <Select
                  aria-label={`Mode ${PLATFORM_LABELS[p]}`}
                  value={platforms[p].syncMode}
                  onChange={(e) => setPlatforms({ ...platforms, [p]: { ...platforms[p], syncMode: e.target.value as ViewSyncMode | "" } })}
                >
                  <option value="">Ikuti mode global</option>
                  {VIEW_SYNC_MODES.map((m) => (
                    <option key={m} value={m}>
                      {VIEW_SYNC_MODE_LABELS[m]}
                    </option>
                  ))}
                </Select>
              </div>
            </div>
          ))}
        </div>
      </section>

      <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-5 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" onClick={() => setEditing(false)} disabled={pending}>
          Batal
        </Button>
        <Button type="submit" pending={pending}>
          {pending ? "Menyimpan..." : "Simpan pengaturan"}
        </Button>
      </div>
    </form>
  );
}
