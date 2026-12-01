"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, PrefixInput, Textarea } from "@/components/ui/form";
import { ImageUpload } from "@/components/ui/image-upload";
import { IMAGE_FORMAT_NOTE, IMAGE_SPECS } from "@/lib/siteContent/imageSpecs";
import { PlatformIcon } from "@/components/ui/brand";
import { sendJson } from "@/lib/client/api";
import { formatIDR } from "@/lib/finance";
import { CalendarClock, Lock, Zap } from "lucide-react";
import {
  PLATFORM_LABELS,
  PLATFORMS,
  SETTLEMENT_MODE_HINTS,
  SETTLEMENT_MODE_LABELS,
  SETTLEMENT_MODES,
  TERMS,
  type Platform,
} from "@/lib/constants";
import { campaignSchema } from "@/lib/validations/campaign";
import { cn } from "@/lib/utils";
import type { CampaignFormInitial } from "@/components/admin/campaign-form-values";

/** Angka dari input: buang pemisah ribuan agar "1.000.000" terbaca 1000000. */
function num(v: string): string {
  return v.replace(/[^\d]/g, "");
}

export function CampaignForm({ initial }: { initial: CampaignFormInitial }) {
  const router = useRouter();
  const [v, setV] = useState(initial);
  const [thumbnailKey, setThumbnailKey] = useState<string | null>(initial.thumbnailKey);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, setPending] = useState(false);
  const isEdit = Boolean(initial.id);

  const set = <K extends keyof CampaignFormInitial>(k: K, value: CampaignFormInitial[K]) => setV((p) => ({ ...p, [k]: value }));
  const setRate = (p: Platform, patch: Partial<{ enabled: boolean; cpm: string }>) =>
    setV((prev) => ({ ...prev, rates: { ...prev.rates, [p]: { ...prev.rates[p], ...patch } } }));

  const estimate = useMemo(() => {
    const budget = Number(num(v.totalBudget)) || 0;
    const cpms = PLATFORMS.filter((p) => v.rates[p].enabled).map((p) => Number(num(v.rates[p].cpm)) || 0);
    const maxCpm = Math.max(0, ...cpms);
    const minCpm = cpms.length ? Math.min(...cpms) : 0;
    return {
      viewsMin: maxCpm > 0 ? Math.floor((budget / maxCpm) * 1000) : 0,
      viewsMax: minCpm > 0 ? Math.floor((budget / minCpm) * 1000) : 0,
    };
  }, [v]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const payload = {
      title: v.title,
      description: v.description,
      youtubeSourceUrl: v.youtubeSourceUrl,
      materialsUrl: v.materialsUrl,
      thumbnailKey,
      totalBudget: num(v.totalBudget),
      minViewsThreshold: num(v.minViewsThreshold) || "0",
      maxEarnPerVideo: num(v.maxEarnPerVideo),
      maxViewsPerVideo: num(v.maxViewsPerVideo),
      cutoffMode: "BUDGET_EXHAUSTED",
      cutoffDays: "",
      settlementMode: v.settlementMode,
      // Akhir hari di WIB agar kampanye tetap buka sampai tengah malam.
      endDate: v.endDate ? `${v.endDate}T23:59:59+07:00` : "",
      platformRates: PLATFORMS.map((p) => ({ platform: p, cpmRate: num(v.rates[p].cpm) || "0", isEnabled: v.rates[p].enabled })),
    };

    const parsed = campaignSchema.safeParse(payload);
    if (!parsed.success) {
      const map: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? "form");
        if (!map[key]) map[key] = issue.message;
      }
      setErrors(map);
      toast.error(parsed.error.issues[0]?.message ?? "Periksa kembali isian form");
      return;
    }
    setErrors({});
    setPending(true);
    const res = isEdit
      ? await sendJson(`/api/admin/campaigns/${initial.id}`, payload, "PATCH")
      : await sendJson<{ id: string }>("/api/admin/campaigns", payload, "POST");

    if (!res.ok) {
      setPending(false);
      toast.error(res.message);
      return;
    }
    toast.success(res.message ?? "Tersimpan");
    const id = isEdit ? initial.id : "id" in res && typeof res.id === "string" ? res.id : null;
    if (!id) {
      setPending(false);
      router.refresh();
      return;
    }
    router.push(`/admin/campaigns/${id}`);
    router.refresh();
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-6 sm:space-y-8">
      <section className="grid gap-5 lg:grid-cols-3">
        <div className="lg:col-span-1">
          <h3 className="text-tremor-default font-semibold text-slate-900">Informasi kampanye</h3>
          <p className="mt-1 text-tremor-label text-slate-500">Ditampilkan ke clipper di daftar kampanye dan landing page.</p>
        </div>
        <div className="space-y-4 lg:col-span-2">
          <Field label="Judul" htmlFor="title" error={errors.title}>
            <Input id="title" value={v.title} onChange={(e) => set("title", e.target.value)} placeholder="Contoh: Podcast Mongga Eps. 12" maxLength={150} />
          </Field>
          <Field label="Deskripsi & aturan" htmlFor="description" error={errors.description} hint="Jelaskan gaya klip, durasi, hashtag wajib, dan larangan.">
            <Textarea id="description" rows={6} value={v.description} onChange={(e) => set("description", e.target.value)} maxLength={5000} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Link video sumber (YouTube)" htmlFor="yt" error={errors.youtubeSourceUrl}>
              <Input id="yt" type="url" value={v.youtubeSourceUrl} onChange={(e) => set("youtubeSourceUrl", e.target.value)} placeholder="https://youtube.com/watch?v=..." />
            </Field>
            <Field label="Link folder bahan" htmlFor="materials" optional error={errors.materialsUrl} hint="Google Drive / Dropbox berisi video mentah, logo, musik.">
              <Input id="materials" type="url" value={v.materialsUrl} onChange={(e) => set("materialsUrl", e.target.value)} placeholder="https://drive.google.com/..." />
            </Field>
          </div>
          <Field label="Thumbnail" optional error={errors.thumbnailKey}>
            <ImageUpload
              endpoint="/api/upload/campaign-thumbnail"
              onChange={setThumbnailKey}
              initialPreviewUrl={initial.thumbnailUrl}
              label="Unggah thumbnail kampanye"
              hint={`Ideal ${IMAGE_SPECS.campaignThumbnail.size} (${IMAGE_SPECS.campaignThumbnail.ratio}). ${IMAGE_FORMAT_NOTE}`}
            />
          </Field>
        </div>
      </section>

      <hr className="border-slate-100" />

      <section className="grid gap-5 lg:grid-cols-3">
        <div>
          <h3 className="text-tremor-default font-semibold text-slate-900">Budget & batas</h3>
          <p className="mt-1 text-tremor-label text-slate-500">Kampanye otomatis dijeda saat budget terpakai 95%.</p>
        </div>
        <div className="space-y-4 lg:col-span-2">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field
              label="Total budget"
              htmlFor="budget"
              error={errors.totalBudget}
              hint={initial.usedBudget !== undefined ? `Sudah terpakai ${formatIDR(initial.usedBudget)}` : undefined}
            >
              <PrefixInput id="budget" prefix="Rp" inputMode="numeric" value={v.totalBudget} onChange={(e) => set("totalBudget", num(e.target.value))} placeholder="5000000" />
            </Field>
            <Field label={TERMS.earnCap} htmlFor="cap" optional error={errors.maxEarnPerVideo} hint="Kosongkan jika tanpa batas.">
              <PrefixInput id="cap" prefix="Rp" inputMode="numeric" value={v.maxEarnPerVideo} onChange={(e) => set("maxEarnPerVideo", num(e.target.value))} />
            </Field>
            <Field label={TERMS.minViews} htmlFor="minviews" error={errors.minViewsThreshold} hint="Dihitung per video.">
              <Input id="minviews" inputMode="numeric" className="tabular" value={v.minViewsThreshold} onChange={(e) => set("minViewsThreshold", num(e.target.value))} />
            </Field>
            <Field
              label={TERMS.viewCap}
              htmlFor="maxviews"
              optional
              error={errors.maxViewsPerVideo}
              hint="Views di atas batas ini tetap tercatat, tapi tidak dibayar. Kosongkan jika tanpa batas."
            >
              <Input
                id="maxviews"
                inputMode="numeric"
                className="tabular"
                placeholder="Contoh: 1000000"
                value={v.maxViewsPerVideo}
                onChange={(e) => set("maxViewsPerVideo", num(e.target.value))}
              />
            </Field>
            <Field
              label="Tanggal berakhir"
              htmlFor="end"
              optional
              error={errors.endDate}
              hint="Masa hitung views berjalan otomatis: berhenti pada tanggal ini, atau sampai budget habis jika tanggal dikosongkan."
            >
              <Input id="end" type="date" value={v.endDate} onChange={(e) => set("endDate", e.target.value)} />
            </Field>
          </div>
        </div>
      </section>

      <hr className="border-slate-100" />

      <section className="grid gap-5 lg:grid-cols-3">
        <div>
          <h3 className="text-tremor-default font-semibold text-slate-900">{TERMS.settlementMode}</h3>
          <p className="mt-1 text-tremor-label text-slate-500">Kapan pendapatan clipper masuk ke saldo mereka. Budget kampanye tetap terpakai saat views disetujui.</p>
        </div>
        <div className="lg:col-span-2">
          <div role="radiogroup" aria-label={TERMS.settlementMode} className="grid gap-3 sm:grid-cols-2">
            {SETTLEMENT_MODES.map((mode) => {
              const Icon = mode === "MONTHLY" ? CalendarClock : Zap;
              const active = v.settlementMode === mode;
              const disabled = Boolean(initial.settlementLocked) && !active;
              return (
                <button
                  key={mode}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  disabled={disabled}
                  onClick={() => set("settlementMode", mode)}
                  className={cn(
                    "flex items-start gap-3 rounded-2xl border p-4 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500",
                    active
                      ? "border-blue-500 bg-blue-50/60 ring-1 ring-blue-500"
                      : "border-slate-200 bg-white hover:border-slate-300 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:border-slate-200",
                  )}
                >
                  <span
                    className={cn(
                      "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl",
                      active ? "bg-blue-600 text-white" : "bg-slate-100 text-slate-500",
                    )}
                  >
                    <Icon className="h-4 w-4" aria-hidden />
                  </span>
                  <span className="min-w-0">
                    <span className={cn("block text-tremor-default font-semibold", active ? "text-blue-900" : "text-slate-900")}>
                      {SETTLEMENT_MODE_LABELS[mode]}
                    </span>
                    <span className="mt-0.5 block text-tremor-label leading-relaxed text-slate-500">{SETTLEMENT_MODE_HINTS[mode]}</span>
                  </span>
                </button>
              );
            })}
          </div>
          {initial.settlementLocked ? (
            <p className="mt-2 inline-flex items-center gap-1.5 text-tremor-label text-slate-500">
              <Lock className="h-3.5 w-3.5" aria-hidden /> Tidak bisa diubah karena kampanye ini sudah punya pendapatan tercatat.
            </p>
          ) : null}
          {errors.settlementMode ? <p className="mt-1 text-xs text-red-600">{errors.settlementMode}</p> : null}
        </div>
      </section>

      <hr className="border-slate-100" />

      <section className="grid gap-5 lg:grid-cols-3">
        <div>
          <h3 className="text-tremor-default font-semibold text-slate-900">{TERMS.rate}</h3>
          <p className="mt-1 text-tremor-label text-slate-500">Rupiah yang dibayar untuk setiap 1.000 views, per platform.</p>
        </div>
        <div className="lg:col-span-2">
          <div className="divide-y divide-slate-100 rounded-tremor-default border border-slate-200">
            {PLATFORMS.map((p) => {
              const rate = v.rates[p];
              return (
                <div key={p} className={cn("flex flex-wrap items-center gap-4 px-4 py-3", !rate.enabled && "bg-slate-50/70")}>
                  <label className="flex min-w-[180px] flex-1 cursor-pointer items-center gap-3">
                    <input
                      type="checkbox"
                      checked={rate.enabled}
                      onChange={(e) => setRate(p, { enabled: e.target.checked })}
                      className="h-5 w-5 rounded border-slate-300 text-blue-600 focus:ring-blue-500 sm:h-4 sm:w-4"
                    />
                    <PlatformIcon platform={p} className={rate.enabled ? "text-slate-700" : "text-slate-400"} />
                    <span className={cn("text-tremor-default font-medium", rate.enabled ? "text-slate-900" : "text-slate-400")}>{PLATFORM_LABELS[p]}</span>
                  </label>
                  <div className="w-full sm:w-56">
                    <PrefixInput
                      prefix="Rp"
                      suffix="/1.000"
                      inputMode="numeric"
                      aria-label={`${TERMS.rate} ${PLATFORM_LABELS[p]}`}
                      disabled={!rate.enabled}
                      value={rate.cpm}
                      onChange={(e) => setRate(p, { cpm: num(e.target.value) })}
                    />
                  </div>
                </div>
              );
            })}
          </div>
          {errors.platformRates ? <p className="mt-1 text-xs text-red-600">{errors.platformRates}</p> : null}
          {estimate.viewsMax > 0 ? (
            <p className="mt-3 rounded-tremor-small bg-blue-50 px-3 py-2 text-tremor-label text-blue-800">
              Estimasi budget ini membiayai sekitar{" "}
              <strong className="tabular">
                {estimate.viewsMin.toLocaleString("id-ID")}
                {estimate.viewsMax !== estimate.viewsMin ? ` – ${estimate.viewsMax.toLocaleString("id-ID")}` : ""}
              </strong>{" "}
              views.
            </p>
          ) : null}
        </div>
      </section>

      <div className="sticky bottom-0 -mx-4 flex flex-col-reverse gap-2 border-t border-slate-100 bg-white/95 px-4 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur sm:static sm:mx-0 sm:flex-row sm:justify-end sm:bg-transparent sm:px-0 sm:pb-0 sm:pt-5 sm:backdrop-blur-none">
        <Button type="button" variant="outline" asChild>
          <Link href={isEdit ? `/admin/campaigns/${initial.id}` : "/admin/campaigns"}>Batal</Link>
        </Button>
        <Button type="submit" pending={pending}>
          {pending ? "Menyimpan..." : isEdit ? "Simpan perubahan" : "Buat kampanye"}
        </Button>
      </div>
    </form>
  );
}
