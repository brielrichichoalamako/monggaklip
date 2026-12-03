"use client";

import { useState } from "react";
import Link from "next/link";
import { Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ClosePeriodButton } from "@/components/admin/ClosePeriodButton";
import { Input } from "@/components/ui/input";
import { Field, PrefixInput, Select } from "@/components/ui/form";
import { PlatformIcon } from "@/components/ui/brand";
import { useApiAction } from "@/components/ui/use-api-action";
import { postJson } from "@/lib/client/api";
import { formatDate } from "@/lib/format";
import { currentCutoffInfo, normalizeCutoffDay, periodLabel } from "@/lib/period";
import { formatIDR, formatInt } from "@/lib/finance";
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

export type CloseNowInitial = {
  periodKey: string;
  label: string;
  amount: number;
  clippers: number;
  autoPayoutCount: number;
  autoPayoutAmount: number;
  rolloverCount: number;
  pendingReadings: number;
  status: "OPEN" | "CLOSING" | "CLOSED";
  early: boolean;
  scheduledCutoffLabel: string;
};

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

type TransferPreview =
  | { kind: "invalid" }
  | {
      kind: "ok";
      periodKey: string;
      cutoffAt: Date;
      payoutAt: Date;
      cutoffDay: number | null;
      payoutDay: number;
      payoutNextMonth: boolean;
    };

/** Pratinjau jadwal untuk periode berjalan, dihitung dengan fungsi yang sama dengan dashboard clipper. */
function transferPreview(cutoffRaw: string, payoutRaw: string): TransferPreview {
  const payoutDay = Number(payoutRaw);
  if (!/^\d+$/.test(payoutRaw) || normalizeCutoffDay(payoutDay) === null) return { kind: "invalid" };

  const trimmed = cutoffRaw.trim();
  const cutoffDay = trimmed === "" ? null : Number(trimmed);
  if (cutoffDay !== null && normalizeCutoffDay(cutoffDay) === null) return { kind: "invalid" };

  const info = currentCutoffInfo(cutoffDay, payoutDay);
  return {
    kind: "ok",
    periodKey: info.periodKey,
    cutoffAt: info.cutoffAt,
    payoutAt: info.payoutAt,
    cutoffDay,
    payoutDay,
    // Transfer jatuh di bulan berikutnya jika tanggal transfer tidak lebih besar dari cutoff (atau cutoff akhir bulan).
    payoutNextMonth: cutoffDay === null || payoutDay <= cutoffDay,
  };
}

export function CloseNowPanel({ info }: { info: CloseNowInitial }) {
  if (info.status === "CLOSED") {
    return (
      <div className="rounded-tremor-default border border-slate-200 bg-slate-50 px-4 py-3 text-tremor-label text-slate-600">
        <p className="font-medium text-slate-900">Buku {info.label} sudah ditutup</p>
        <p className="mt-1">
          Pendapatan baru masuk ke periode berikutnya.{" "}
          <Link href={`/admin/settlements?period=${info.periodKey}`} className="font-medium text-blue-700 underline underline-offset-2">
            Lihat rekap
          </Link>
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-tremor-default border border-slate-200 px-4 py-3">
      <p className="text-tremor-default font-medium text-slate-900">Tutup buku {info.label} sekarang</p>
      <p className="mt-1 text-tremor-label text-slate-500">
        {info.early
          ? `Jadwal periode ini masih ${info.scheduledCutoffLabel}. Menutup sekarang mengunci pendapatan yang sudah tercatat. Views yang disetujui setelahnya masuk periode berikutnya.`
          : "Batas jadwal periode ini sudah lewat. Tutup buku mengunci pendapatan yang sudah tercatat dan membuat antrean transfer."}
      </p>
      {info.pendingReadings > 0 && info.status !== "CLOSING" ? (
        <p className="mt-2 text-tremor-label text-amber-800">
          Masih ada {formatInt(info.pendingReadings)} video yang belum diperiksa.{" "}
          <Link href="/admin/views" className="font-medium underline underline-offset-2">
            Periksa dulu di Verifikasi views
          </Link>
          .
        </p>
      ) : null}
      <div className="mt-3">
        <ClosePeriodButton
          periodKey={info.periodKey}
          label={info.label}
          amount={info.amount}
          clippers={info.clippers}
          autoPayoutCount={info.autoPayoutCount}
          autoPayoutAmount={info.autoPayoutAmount}
          rolloverCount={info.rolloverCount}
          resume={info.status === "CLOSING"}
          early={info.early}
          scheduleLabel={info.scheduledCutoffLabel}
          disabled={info.pendingReadings > 0 && info.status !== "CLOSING"}
        />
      </div>
    </div>
  );
}

function TransferPreviewBox({ cutoffRaw, payoutRaw }: { cutoffRaw: string; payoutRaw: string }) {
  const p = transferPreview(cutoffRaw, payoutRaw);

  if (p.kind === "invalid") {
    return (
      <p className="text-tremor-label text-slate-500">Isi tanggal dengan angka 1–28 untuk melihat pratinjau jadwal.</p>
    );
  }

  const showWarning = p.payoutNextMonth && p.cutoffDay !== null;

  return (
    <div className="rounded-tremor-default border border-slate-200 bg-slate-50 px-4 py-3 text-tremor-label text-slate-700">
      <p className="font-medium text-slate-900">Pratinjau {periodLabel(p.periodKey)}</p>
      <p className="mt-1">Tutup buku: {formatDate(p.cutoffAt)}, pukul 23:59 WIB</p>
      <p>Target transfer: {formatDate(p.payoutAt)}, pukul 09:00 WIB</p>
      {p.cutoffDay === null && (
        <p className="mt-1 text-slate-500">Tutup buku di akhir bulan, jadi transfer selalu jatuh di bulan berikutnya.</p>
      )}
      {showWarning && (
        <p className="mt-2 rounded-tremor-default border border-amber-200 bg-amber-50 px-3 py-2 text-amber-800">
          Tanggal transfer ({p.payoutDay}) tidak lebih besar dari tanggal tutup buku ({p.cutoffDay}), jadi transfer akan jatuh di bulan berikutnya. Pastikan ini disengaja.
        </p>
      )}
    </div>
  );
}

function EditButton({ onClick }: { onClick: () => void }) {
  return (
    <div className="mt-4 flex justify-end">
      <Button type="button" size="sm" variant="outline" onClick={onClick}>
        <Pencil className="h-3.5 w-3.5" aria-hidden /> Edit
      </Button>
    </div>
  );
}

export function SettingsForm({ initial, section }: { initial: SettingsInitial; section: "payout" | "views" }) {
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

  if (!editing && section === "payout") {
    return (
      <div>
        <dl className="grid gap-4 sm:grid-cols-2">
          <Detail label="Minimal pencairan otomatis" value={formatIDR(initial.minWithdrawAmount)} />
          <Detail label="Biaya admin transfer" value={formatIDR(initial.adminTransferFee)} />
          <Detail label="Tanggal tutup buku" value={cutoffLabel(initial.cutoffDayOfMonth)} />
          <Detail label="Target tanggal transfer" value={`Setiap tanggal ${initial.payoutDayOfMonth}`} />
          <div className="sm:col-span-2">
            <Detail label="Tutup buku otomatis" value={initial.autoCutoffEnabled ? "Aktif lewat jadwal" : "Nonaktif, ditutup manual"} />
          </div>
        </dl>
        <EditButton onClick={open} />
      </div>
    );
  }

  if (!editing) {
    return (
      <div>
        <dl className="grid gap-4 sm:grid-cols-2">
          <Detail label={TERMS.autoCheck} value={VIEW_SYNC_MODE_LABELS[initial.viewSyncMode]} />
          <Detail label="Jadwal cek ulang" value={viewWindowLabel(initial.viewSyncMode, initial.scrapeIntervalHours)} />
          <Detail label="Info target pengecekan per hari" value={`${initial.dailyScrapeQuota} video (tidak membatasi)`} />
          <Detail label="Verifikasi akun sosmed" value={VERIFICATION_MODE_LABELS[initial.verificationMode]} />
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
        <EditButton onClick={open} />
      </div>
    );
  }

  return (
    <form
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        const payout = section === "payout";
        void run(() =>
          postJson("/api/admin/settings", {
            minWithdrawAmount: payout ? v.minWithdrawAmount : initial.minWithdrawAmount,
            adminTransferFee: payout ? v.adminTransferFee : initial.adminTransferFee,
            cutoffDayOfMonth: payout ? (v.cutoffDayOfMonth.trim() === "" ? null : v.cutoffDayOfMonth) : initial.cutoffDayOfMonth,
            payoutDayOfMonth: payout ? v.payoutDayOfMonth : initial.payoutDayOfMonth,
            autoCutoffEnabled: payout ? v.autoCutoffEnabled : initial.autoCutoffEnabled,
            viewSyncMode: payout ? initial.viewSyncMode : v.viewSyncMode,
            verificationMode: payout ? initial.verificationMode : v.verificationMode,
            dailyScrapeQuota: payout ? initial.dailyScrapeQuota : v.dailyScrapeQuota,
            scrapeIntervalHours: payout ? initial.scrapeIntervalHours : v.scrapeIntervalHours,
            platformOverrides: payout
              ? {}
              : Object.fromEntries(
                  PLATFORMS.map((p) => [p, { enabled: platforms[p].enabled, syncMode: platforms[p].syncMode || undefined }]),
                ),
          }),
        ).then((ok) => {
          if (ok) setEditing(false);
        });
      }}
    >
      {section === "payout" ? (
        <div className="grid gap-4 sm:grid-cols-2">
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
            <TransferPreviewBox cutoffRaw={v.cutoffDayOfMonth} payoutRaw={v.payoutDayOfMonth} />
          </div>
          <div className="sm:col-span-2">
            <label className="flex cursor-pointer items-start gap-3 rounded-tremor-default border border-slate-200 px-4 py-3">
              <input
                type="checkbox"
                checked={v.autoCutoffEnabled}
                onChange={(e) => setV({ ...v, autoCutoffEnabled: e.target.checked })}
                className="mt-0.5 h-5 w-5 rounded border-slate-300 text-blue-600 focus:ring-blue-500 sm:h-4 sm:w-4"
              />
              <span className="text-tremor-default">
                <span className="block font-medium text-slate-900">Tutup buku otomatis lewat jadwal</span>
                <span className="mt-0.5 block text-tremor-label text-slate-500">
                  Setelah tanggal tutup buku, buku ditutup sendiri jika tidak ada video yang masih menunggu pemeriksaan.
                </span>
              </span>
            </label>
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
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
            <Field label="Info target pengecekan per hari" htmlFor="quota" hint="Hanya sebagai informasi/acuan harian. Jika melebihi angka ini, pengecekan otomatis tetap berjalan.">
              <Input id="quota" inputMode="numeric" className="tabular" value={v.dailyScrapeQuota} onChange={(e) => setV({ ...v, dailyScrapeQuota: digits(e.target.value) })} />
            </Field>
            <Field label="Cek ulang setiap (jam)" htmlFor="interval" hint="Setiap video dicek ulang setelah jeda ini. Mode manual tidak memakai jadwal.">
              <Input id="interval" inputMode="numeric" className="tabular" value={v.scrapeIntervalHours} onChange={(e) => setV({ ...v, scrapeIntervalHours: digits(e.target.value) })} />
            </Field>
          </div>
          <div>
            <h3 className="text-tremor-default font-semibold text-slate-900">Platform</h3>
            <p className="mt-1 text-tremor-label text-slate-500">Nonaktifkan platform untuk menghentikan pengecekan. Mode khusus mengganti mode global.</p>
            <div className="mt-3 divide-y divide-slate-100 rounded-tremor-default border border-slate-200">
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
          </div>
        </div>
      )}

      <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-5 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" onClick={() => setEditing(false)} disabled={pending}>
          Batal
        </Button>
        <Button type="submit" pending={pending}>
          {pending ? "Menyimpan..." : "Simpan perubahan"}
        </Button>
      </div>
    </form>
  );
}
