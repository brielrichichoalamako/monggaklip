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
  TERMS,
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
  cutoffDayOfMonth: number | null;
  payoutDayOfMonth: number;
  autoCutoffEnabled: boolean;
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

function cutoffLabel(day: number | null) {
  return day === null ? "Akhir bulan kalender (23:59 WIB)" : `Setiap tanggal ${day}, pukul 23:59 WIB`;
}

export function SettingsForm({ initial }: { initial: SettingsInitial }) {
  const { pending, run } = useApiAction();
  const [editing, setEditing] = useState(false);
  const [v, setV] = useState({
    minWithdrawAmount: String(initial.minWithdrawAmount),
    adminTransferFee: String(initial.adminTransferFee),
    cutoffDayOfMonth: initial.cutoffDayOfMonth === null ? "" : String(initial.cutoffDayOfMonth),
    payoutDayOfMonth: String(initial.payoutDayOfMonth),
    autoCutoffEnabled: initial.autoCutoffEnabled,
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
      cutoffDayOfMonth: initial.cutoffDayOfMonth === null ? "" : String(initial.cutoffDayOfMonth),
      payoutDayOfMonth: String(initial.payoutDayOfMonth),
      autoCutoffEnabled: initial.autoCutoffEnabled,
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
          <Detail label="Minimal pencairan otomatis" value={formatIDR(initial.minWithdrawAmount)} />
          <Detail label="Biaya admin transfer" value={formatIDR(initial.adminTransferFee)} />
          <Detail label="Tanggal tutup buku" value={cutoffLabel(initial.cutoffDayOfMonth)} />
          <Detail label="Target tanggal transfer" value={`Setiap tanggal ${initial.payoutDayOfMonth}`} />
          <Detail label="Tutup buku otomatis (cron)" value={initial.autoCutoffEnabled ? "Aktif" : "Nonaktif (manual admin)"} />
          <Detail label={TERMS.autoCheck} value={VIEW_SYNC_MODE_LABELS[initial.viewSyncMode]} />
          <Detail label="Jadwal cek ulang" value={viewWindowLabel(initial.viewSyncMode, initial.scrapeIntervalHours)} />
          <Detail label="Verifikasi akun sosmed" value={VERIFICATION_MODE_LABELS[initial.verificationMode]} />
          <Detail label="Jatah pengecekan per hari" value={`${initial.dailyScrapeQuota} video`} />
        </dl>
        <ul className="mt-4 divide-y divide-slate-100 rounded-tremor-default border border-slate-200">
          {PLATFORMS.map((p) => (
            <li key={p} className="flex items-center justify-between gap-3 px-4 py-3">
              <span className="inline-flex items-center gap-2 text-tremor-default font-medium text-slate-900">
                <PlatformIcon platform={p} className="text-slate-600" />
                {PLATFORM_LABELS[p]}
              </span>
              <span className="text-right text-tremor-label text-slate-500">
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
            cutoffDayOfMonth: v.cutoffDayOfMonth.trim() === "" ? null : v.cutoffDayOfMonth,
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
          <h3 className="text-tremor-default font-semibold text-slate-900">Tutup buku & pencairan otomatis</h3>
          <p className="mt-1 text-tremor-label text-slate-500">
            Saldo clipper yang mencapai batas minimal otomatis dibuatkan antrean transfer saat tutup buku. Saldo di bawah minimal rollover ke periode berikutnya.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:col-span-2">
          <Field label="Minimal pencairan otomatis" htmlFor="minw" hint="Saldo di bawah angka ini otomatis rollover.">
            <PrefixInput id="minw" prefix="Rp" inputMode="numeric" value={v.minWithdrawAmount} onChange={(e) => setV({ ...v, minWithdrawAmount: digits(e.target.value) })} />
          </Field>
          <Field label="Biaya admin transfer" htmlFor="fee" hint="Dipotong dari jumlah yang ditransfer.">
            <PrefixInput id="fee" prefix="Rp" inputMode="numeric" value={v.adminTransferFee} onChange={(e) => setV({ ...v, adminTransferFee: digits(e.target.value) })} />
          </Field>
          <Field
            label="Tanggal tutup buku (1–28)"
            htmlFor="cutoffDay"
            optional
            hint="Pukul 23:59 WIB (misal 20). Kosongkan untuk akhir bulan kalender."
          >
            <Input
              id="cutoffDay"
              inputMode="numeric"
              className="tabular"
              placeholder="20"
              value={v.cutoffDayOfMonth}
              onChange={(e) => setV({ ...v, cutoffDayOfMonth: digits(e.target.value) })}
            />
          </Field>
          <Field label="Target tanggal transfer (1–28)" htmlFor="payoutDay" hint="Estimasi hari transfer kolektif ke clipper (misal 25).">
            <Input
              id="payoutDay"
              inputMode="numeric"
              className="tabular"
              placeholder="25"
              value={v.payoutDayOfMonth}
              onChange={(e) => setV({ ...v, payoutDayOfMonth: digits(e.target.value) })}
            />
          </Field>
          <div className="sm:col-span-2">
            <label className="flex cursor-pointer items-start gap-3 rounded-tremor-default border border-slate-200 px-4 py-3">
              <input
                type="checkbox"
                checked={v.autoCutoffEnabled}
                onChange={(e) => setV({ ...v, autoCutoffEnabled: e.target.checked })}
                className="mt-0.5 h-5 w-5 rounded border-slate-300 text-blue-600 focus:ring-blue-500 sm:h-4 sm:w-4"
              />
              <span className="text-tremor-default">
                <span className="block font-medium text-slate-900">Aktifkan tutup buku & auto-payout otomatis via cron</span>
                <span className="mt-0.5 block text-tremor-label text-slate-500">
                  Endpoint <code>/api/cron/monthly-cutoff</code> akan otomatis menutup buku setelah lewat tanggal cutoff jika tidak ada antrean verifikasi views yang tertunda.
                </span>
              </span>
            </label>
          </div>
        </div>
      </section>

      <hr className="border-slate-100" />

      <section className="grid gap-5 lg:grid-cols-3">
        <div>
          <h3 className="text-tremor-default font-semibold text-slate-900">{TERMS.autoCheck}</h3>
          <p className="mt-1 text-tremor-label text-slate-500">Mode terjadwal membatasi jumlah pengecekan per hari agar biaya tetap terkendali.</p>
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
          <Field label="Verifikasi akun sosmed" htmlFor="verif" hint="Mode otomatis (cek bio) belum tersedia.">
            <Select id="verif" value={v.verificationMode} onChange={(e) => setV({ ...v, verificationMode: e.target.value as VerificationMode })}>
              {VERIFICATION_MODES.map((m) => (
                <option key={m} value={m} disabled={m === "AUTO"}>
                  {VERIFICATION_MODE_LABELS[m]}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Jatah pengecekan per hari" htmlFor="quota" hint="Jumlah video maksimal yang dicek dalam sehari.">
            <Input id="quota" inputMode="numeric" className="tabular" value={v.dailyScrapeQuota} onChange={(e) => setV({ ...v, dailyScrapeQuota: digits(e.target.value) })} />
          </Field>
          <Field label="Cek ulang setiap (jam)" htmlFor="interval" hint="Setiap video dicek ulang setelah jeda ini. Mode manual tidak memakai jadwal.">
            <Input id="interval" inputMode="numeric" className="tabular" value={v.scrapeIntervalHours} onChange={(e) => setV({ ...v, scrapeIntervalHours: digits(e.target.value) })} />
          </Field>
        </div>
      </section>

      <hr className="border-slate-100" />

      <section className="grid gap-5 lg:grid-cols-3">
        <div>
          <h3 className="text-tremor-default font-semibold text-slate-900">Platform</h3>
          <p className="mt-1 text-tremor-label text-slate-500">Nonaktifkan platform untuk menghentikan pengecekan views. Mode khusus per platform mengganti mode global.</p>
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
                <span className="min-w-0 text-tremor-default font-medium text-slate-900">{PLATFORM_LABELS[p]}</span>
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
