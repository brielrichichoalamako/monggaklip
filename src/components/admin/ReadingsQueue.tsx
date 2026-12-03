"use client";

import { useEffect, useMemo, useState } from "react";
import { Check, ExternalLink, Info, Pause, Play, ShieldCheck, TriangleAlert, X } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Textarea } from "@/components/ui/form";
import { PlatformIcon } from "@/components/ui/brand";
import { Table, TBody, Td, Th, THead, Tr } from "@/components/ui/table";
import { useApiAction } from "@/components/ui/use-api-action";
import { postJson } from "@/lib/client/api";
import { formatIDR, formatInt } from "@/lib/finance";
import {
  PLATFORM_LABELS,
  READING_FLAG_INFO,
  READING_RECOMMENDATION_LABELS,
  type Platform,
  type ReadingFlag,
  type ReadingRecommendation,
} from "@/lib/constants";

export type ReadingRowData = {
  id: string;
  platform: Platform;
  videoUrl: string;
  videoLabel: string;
  campaignId: string;
  campaignTitle: string;
  clipperName: string;
  username: string;
  previousViews: number;
  latestViews: number;
  deltaViews: number;
  earnings: number;
  cpm: number;
  flags: ReadingFlag[];
  recommendation: ReadingRecommendation;
  /** Sudah diformat di server supaya tidak beda antara server dan browser. */
  scrapedLabel: string;
  /** Ditahan admin: tidak bisa disetujui, dan tidak dicek ulang sampai dilanjutkan. */
  held: boolean;
  /** Kampanye dibayar bulanan: pendapatan menunggu tutup buku, bukan langsung ke saldo. */
  monthly: boolean;
};

const QUICK_REJECT_REASONS = [
  "Angka views tidak sesuai dengan video",
  "Video lama, bukan untuk kampanye ini",
  "Dicurigai views tidak organik",
  "Akan diisi manual oleh admin",
];

const checkboxClass = "h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500";

function RecommendationBadge({ value }: { value: ReadingRecommendation }) {
  return value === "APPROVE" ? (
    <Badge color="emerald" dot>
      {READING_RECOMMENDATION_LABELS.APPROVE}
    </Badge>
  ) : (
    <Badge color="amber" dot>
      {READING_RECOMMENDATION_LABELS.CHECK}
    </Badge>
  );
}

export function ReadingsQueue({ rows }: { rows: ReadingRowData[] }) {
  const { pending, run } = useApiAction();
  const [selected, setSelected] = useState<string[]>([]);
  const [approveIds, setApproveIds] = useState<string[] | null>(null);
  const [rejectIds, setRejectIds] = useState<string[] | null>(null);
  const [detail, setDetail] = useState<ReadingRowData | null>(null);
  const [confirmed, setConfirmed] = useState(false);
  const [note, setNote] = useState("");

  const byId = useMemo(() => new Map(rows.map((r) => [r.id, r])), [rows]);
  // Hanya baris yang menunggu yang bisa dipilih. Baris ditahan dilanjutkan atau ditolak lewat tombol di barisnya.
  const selectable = useMemo(() => rows.filter((r) => !r.held), [rows]);
  const selectableSet = useMemo(() => new Set(selectable.map((r) => r.id)), [selectable]);

  // Bersihkan pilihan lama saat halaman berpindah atau data berubah setelah aksi/refresh.
  useEffect(() => {
    setSelected((cur) => {
      const next = cur.filter((id) => selectableSet.has(id));
      return next.length === cur.length ? cur : next;
    });
  }, [selectableSet]);

  const selectedRows = selected.map((id) => byId.get(id)).filter((r): r is ReadingRowData => Boolean(r && !r.held));
  const selectedIds = selectedRows.map((r) => r.id);
  const selectedTotal = selectedRows.reduce((sum, r) => sum + r.earnings, 0);
  const safeIds = selectable.filter((r) => r.recommendation === "APPROVE").map((r) => r.id);
  const allSelected = selectable.length > 0 && selectedIds.length === selectable.length;

  const approveRows = (approveIds ?? []).map((id) => byId.get(id)).filter((r): r is ReadingRowData => Boolean(r));
  const approveTotal = approveRows.reduce((sum, r) => sum + r.earnings, 0);
  const approveClippers = new Set(approveRows.map((r) => r.clipperName)).size;
  const approveNeedsCheck = approveRows.filter((r) => r.recommendation === "CHECK");
  const approveMonthlyTotal = approveRows.filter((r) => r.monthly).reduce((sum, r) => sum + r.earnings, 0);

  function toggle(id: string) {
    setSelected((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]));
  }

  async function holdSelected(ids: string[]) {
    const ok = await run(() => postJson("/api/admin/view-readings/hold", { ids }));
    if (ok) setSelected((cur) => cur.filter((id) => !ids.includes(id)));
  }

  async function resumeIds(ids: string[]) {
    const ok = await run(() => postJson("/api/admin/view-readings/resume", { ids }), {
      success: "Dilanjutkan. Views dicek ulang pada pengecekan berikutnya.",
    });
    if (ok) setSelected((cur) => cur.filter((id) => !ids.includes(id)));
  }

  function openApprove(ids: string[]) {
    setConfirmed(false);
    setApproveIds(ids);
  }

  function openReject(ids: string[]) {
    setNote("");
    setRejectIds(ids);
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 px-4 py-3 sm:px-5">
        <Button size="sm" variant="outline" className="max-sm:flex-1" disabled={selectable.length === 0} onClick={() => setSelected(allSelected ? [] : selectable.map((r) => r.id))}>
          {allSelected ? "Batal pilih" : "Pilih halaman ini"}
        </Button>
        <Button size="sm" variant="outline" className="max-sm:flex-1" disabled={safeIds.length === 0} onClick={() => setSelected(safeIds)}>
          <ShieldCheck className="h-3.5 w-3.5" aria-hidden /> Pilih yang aman ({safeIds.length})
        </Button>
        <div className="flex w-full flex-wrap items-center gap-2 sm:ml-auto sm:w-auto">
          {selectedIds.length > 0 ? (
            <span className="tabular w-full text-tremor-label text-slate-500 sm:w-auto">
              {selectedIds.length} dipilih · {formatIDR(selectedTotal)}
            </span>
          ) : null}
          <Button size="sm" variant="outline" className="max-sm:flex-1" disabled={selectedIds.length === 0 || pending} onClick={() => holdSelected(selectedIds)}>
            <Pause className="h-3.5 w-3.5" aria-hidden /> Tahan terpilih
          </Button>
          <Button size="sm" variant="outline" className="max-sm:flex-1" disabled={selectedIds.length === 0} onClick={() => openReject(selectedIds)}>
            <X className="h-3.5 w-3.5" aria-hidden /> Tolak terpilih
          </Button>
          <Button size="sm" className="max-sm:w-full" disabled={selectedIds.length === 0} onClick={() => openApprove(selectedIds)}>
            <Check className="h-3.5 w-3.5" aria-hidden /> Setujui terpilih
          </Button>
        </div>
      </div>

      <Table>
        <THead>
          <tr>
            <Th className="w-10">
              <input
                type="checkbox"
                className={checkboxClass}
                checked={allSelected}
                onChange={() => setSelected(allSelected ? [] : selectable.map((r) => r.id))}
                disabled={selectable.length === 0}
                aria-label="Pilih semua di halaman ini"
              />
            </Th>
            <Th>Video</Th>
            <Th>Clipper</Th>
            <Th className="text-right">Views</Th>
            <Th className="text-right">Pendapatan</Th>
            <Th>Rekomendasi</Th>
            <Th className="text-right">Aksi</Th>
          </tr>
        </THead>
        <TBody>
          {rows.map((r) => (
            <Tr key={r.id} className={r.held ? "bg-slate-50/70" : selected.includes(r.id) ? "bg-blue-50/40" : undefined}>
              <Td label="Pilih">
                <input
                  type="checkbox"
                  className={`${checkboxClass} max-md:h-5 max-md:w-5`}
                  checked={selected.includes(r.id)}
                  onChange={() => toggle(r.id)}
                  disabled={r.held}
                  aria-label={`Pilih ${r.videoLabel}`}
                />
              </Td>
              <Td>
                <div className="flex items-center gap-2">
                  <PlatformIcon platform={r.platform} className="text-slate-500" />
                  <a
                    href={r.videoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex max-w-[220px] items-center gap-1 truncate font-medium text-slate-900 hover:text-blue-600"
                  >
                    <span className="truncate">{r.videoLabel}</span>
                    <ExternalLink className="h-3 w-3 shrink-0" aria-hidden />
                  </a>
                </div>
                <p className="max-w-[240px] truncate text-tremor-label text-slate-500">{r.campaignTitle}</p>
              </Td>
              <Td label="Clipper">
                <p className="text-slate-900">{r.clipperName}</p>
                <p className="text-tremor-label text-slate-500">@{r.username}</p>
              </Td>
              <Td label="Views" className="tabular text-right">
                <p className="font-medium text-slate-900">{formatInt(r.latestViews)}</p>
                <p className="text-tremor-label text-slate-500">dari {formatInt(r.previousViews)}</p>
              </Td>
              <Td label="Pendapatan" className="tabular text-right">
                <p className="font-medium text-slate-900">{formatIDR(r.earnings)}</p>
                <p className="text-tremor-label text-slate-500">+{formatInt(r.deltaViews)} views</p>
              </Td>
              <Td label="Rekomendasi">
                {r.held ? (
                  <Badge color="slate" dot>
                    Ditahan
                  </Badge>
                ) : (
                  <RecommendationBadge value={r.recommendation} />
                )}
                {r.flags.length > 0 ? (
                  <ul className="mt-1.5 space-y-0.5">
                    {r.flags.slice(0, 2).map((f) => (
                      <li key={f} className="flex items-center gap-1 text-tremor-label text-slate-500">
                        {READING_FLAG_INFO[f].level === "warn" ? (
                          <TriangleAlert className="h-3 w-3 shrink-0 text-amber-500" aria-hidden />
                        ) : (
                          <Info className="h-3 w-3 shrink-0 text-slate-400" aria-hidden />
                        )}
                        {READING_FLAG_INFO[f].label}
                      </li>
                    ))}
                    {r.flags.length > 2 ? <li className="text-tremor-label text-slate-400">+{r.flags.length - 2} lainnya</li> : null}
                  </ul>
                ) : null}
              </Td>
              <Td>
                <div className="flex gap-2 max-md:[&>button]:flex-1 md:justify-end md:gap-1.5">
                  <Button size="sm" variant="ghost" onClick={() => setDetail(r)}>
                    Detail
                  </Button>
                  {r.held ? (
                    <>
                      <Button size="sm" variant="outline" onClick={() => openReject([r.id])}>
                        Tolak
                      </Button>
                      <Button size="sm" pending={pending} onClick={() => resumeIds([r.id])}>
                        <Play className="h-3.5 w-3.5" aria-hidden /> Lanjutkan
                      </Button>
                    </>
                  ) : (
                    <>
                      <Button size="sm" variant="outline" disabled={pending} onClick={() => holdSelected([r.id])}>
                        Tahan
                      </Button>
                      <Button size="sm" variant="outline" onClick={() => openReject([r.id])}>
                        Tolak
                      </Button>
                      <Button size="sm" onClick={() => openApprove([r.id])}>
                        Setujui
                      </Button>
                    </>
                  )}
                </div>
              </Td>
            </Tr>
          ))}
        </TBody>
      </Table>

      <Dialog
        open={approveIds !== null}
        onOpenChange={(open) => !open && setApproveIds(null)}
        title="Setujui views dan pendapatan"
        description="Setelah disetujui, budget kampanye langsung terpakai. Kampanye per video langsung menambah saldo clipper; kampanye bulanan masuk saldo saat tutup buku. Ini tidak bisa dibatalkan dari sini."
        footer={
          <>
            <Button variant="outline" onClick={() => setApproveIds(null)}>
              Batal
            </Button>
            <Button
              pending={pending}
              disabled={!confirmed || approveRows.length === 0}
              onClick={async () => {
                const ok = await run(() => postJson("/api/admin/view-readings/approve", { ids: approveRows.map((r) => r.id) }));
                if (ok) {
                  setApproveIds(null);
                  setSelected((cur) => cur.filter((id) => !approveRows.some((r) => r.id === id)));
                }
              }}
            >
              Setujui {approveRows.length} video
            </Button>
          </>
        }
      >
        <div className="rounded-tremor-default bg-slate-50 p-3 text-tremor-default text-slate-700">
          <p>
            <strong className="tabular text-slate-900">{formatIDR(approveTotal)}</strong> untuk{" "}
            <strong className="text-slate-900">{approveClippers}</strong> clipper dari{" "}
            <strong className="text-slate-900">{approveRows.length}</strong> video.
          </p>
          {approveMonthlyTotal > 0 ? (
            <p className="mt-1 text-tremor-label text-violet-700">
              {formatIDR(approveMonthlyTotal)} dari kampanye bulanan, masuk saldo saat tutup buku.
            </p>
          ) : null}
        </div>
        <ul className="mt-3 max-h-40 divide-y divide-slate-100 overflow-y-auto rounded-tremor-default border border-slate-200 text-tremor-label">
          {approveRows.map((r) => (
            <li key={r.id} className="flex items-center justify-between gap-3 px-3 py-2">
              <span className="min-w-0 truncate text-slate-700">
                {r.videoLabel} · {formatInt(r.latestViews)} views
              </span>
              <span className="tabular shrink-0 font-medium text-slate-900">{formatIDR(r.earnings)}</span>
            </li>
          ))}
        </ul>
        {approveNeedsCheck.length > 0 ? (
          <div className="mt-3 flex gap-2 rounded-tremor-default border border-amber-200 bg-amber-50 p-3 text-tremor-label text-amber-900">
            <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            <p>
              {approveNeedsCheck.length} video bertanda <strong>Periksa dulu</strong>. Buka videonya dan cocokkan jumlah views sebelum menyetujui.
            </p>
          </div>
        ) : null}
        <label className="mt-4 flex cursor-pointer items-start gap-2.5 text-tremor-default text-slate-800">
          <input type="checkbox" className={`${checkboxClass} mt-0.5`} checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} />
          Saya sudah memeriksa jumlah views dan pendapatannya sudah benar.
        </label>
      </Dialog>

      <Dialog
        open={rejectIds !== null}
        onOpenChange={(open) => !open && setRejectIds(null)}
        title="Tolak views hasil pengecekan"
        description="Angka ini tidak dipakai dan saldo clipper tidak berubah. Video akan dicek ulang pada pengecekan berikutnya."
        footer={
          <>
            <Button variant="outline" onClick={() => setRejectIds(null)}>
              Batal
            </Button>
            <Button
              variant="destructive"
              pending={pending}
              onClick={async () => {
                const ids = rejectIds ?? [];
                const ok = await run(() => postJson("/api/admin/view-readings/reject", { ids, note: note.trim() || undefined }));
                if (ok) {
                  setRejectIds(null);
                  setSelected((cur) => cur.filter((id) => !ids.includes(id)));
                }
              }}
            >
              Tolak {rejectIds?.length ?? 0} video
            </Button>
          </>
        }
      >
        <div className="mb-3 flex flex-wrap gap-1.5">
          {QUICK_REJECT_REASONS.map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setNote(r)}
              className="rounded-full border border-slate-200 px-3 py-2 text-xs text-slate-600 hover:border-slate-300 hover:bg-slate-50 sm:px-2.5 sm:py-1"
            >
              {r}
            </button>
          ))}
        </div>
        <Field label="Catatan" htmlFor="reject-note" optional>
          <Textarea id="reject-note" rows={3} value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} />
        </Field>
      </Dialog>

      <Dialog
        open={detail !== null}
        onOpenChange={(open) => !open && setDetail(null)}
        title="Detail pembacaan views"
        description={detail ? `${PLATFORM_LABELS[detail.platform]} · diambil ${detail.scrapedLabel}` : undefined}
        size="lg"
        footer={
          detail ? (
            <>
              <Button variant="outline" asChild>
                <a href={detail.videoUrl} target="_blank" rel="noopener noreferrer">
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden /> Buka video
                </a>
              </Button>
              <Button
                variant="outline"
                onClick={() => {
                  const id = detail.id;
                  setDetail(null);
                  openReject([id]);
                }}
              >
                Tolak
              </Button>
              {detail.held ? (
                <Button
                  onClick={() => {
                    const id = detail.id;
                    setDetail(null);
                    resumeIds([id]);
                  }}
                >
                  <Play className="h-3.5 w-3.5" aria-hidden /> Lanjutkan
                </Button>
              ) : (
                <Button
                  onClick={() => {
                    const id = detail.id;
                    setDetail(null);
                    openApprove([id]);
                  }}
                >
                  Setujui
                </Button>
              )}
            </>
          ) : null
        }
      >
        {detail ? (
          <div className="space-y-4 text-tremor-default">
            <dl className="grid gap-3 sm:grid-cols-2">
              <div>
                <dt className="text-tremor-label text-slate-500">Clipper</dt>
                <dd className="font-medium text-slate-900">
                  {detail.clipperName} <span className="font-normal text-slate-500">@{detail.username}</span>
                </dd>
              </div>
              <div>
                <dt className="text-tremor-label text-slate-500">Kampanye</dt>
                <dd className="font-medium text-slate-900">{detail.campaignTitle}</dd>
              </div>
              <div>
                <dt className="text-tremor-label text-slate-500">Views tercatat sebelumnya</dt>
                <dd className="tabular font-medium text-slate-900">{formatInt(detail.previousViews)}</dd>
              </div>
              <div>
                <dt className="text-tremor-label text-slate-500">Views hasil pengecekan</dt>
                <dd className="tabular font-medium text-slate-900">{formatInt(detail.latestViews)}</dd>
              </div>
            </dl>

            <div className="rounded-tremor-default border border-slate-200 bg-slate-50 p-3">
              <p className="text-tremor-label font-medium uppercase tracking-wide text-slate-500">Perhitungan</p>
              <p className="tabular mt-1 text-slate-800">
                {formatInt(detail.deltaViews)} views ÷ 1.000 × {formatIDR(detail.cpm)} ={" "}
                <strong className="text-slate-900">{formatIDR(detail.earnings)}</strong>
              </p>
              <p className="mt-1 text-tremor-label text-slate-500">
                Angka akhir dihitung ulang saat disetujui, memakai views dan budget saat itu.
              </p>
            </div>

            <div>
              <div className="flex items-center gap-2">
                <p className="font-medium text-slate-900">Rekomendasi</p>
                <RecommendationBadge value={detail.recommendation} />
              </div>
              {detail.flags.length === 0 ? (
                <p className="mt-1.5 text-slate-600">Tidak ada hal yang mencurigakan. Angkanya wajar untuk disetujui.</p>
              ) : (
                <ul className="mt-2 space-y-2">
                  {detail.flags.map((f) => (
                    <li key={f} className="flex gap-2">
                      {READING_FLAG_INFO[f].level === "warn" ? (
                        <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" aria-hidden />
                      ) : (
                        <Info className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" aria-hidden />
                      )}
                      <div>
                        <p className="font-medium text-slate-900">{READING_FLAG_INFO[f].label}</p>
                        <p className="text-tremor-label text-slate-600">{READING_FLAG_INFO[f].hint}</p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        ) : null}
      </Dialog>
    </>
  );
}
