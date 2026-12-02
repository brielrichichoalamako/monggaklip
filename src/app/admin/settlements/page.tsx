import type { ReactNode } from "react";
import Link from "next/link";
import { AlertTriangle, Banknote, BookCheck, CalendarClock, ChevronRight, Info } from "lucide-react";
import { Card, CardHeader } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { KpiCard } from "@/components/ui/kpi-card";
import { Badge, StatusBadge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { ClosePeriodButton } from "@/components/admin/ClosePeriodButton";
import { PayoutDateButton } from "@/components/admin/PayoutDateButton";
import { requireRole } from "@/lib/auth/session";
import { formatIDR, formatInt } from "@/lib/finance";
import { formatDate, formatDateTime } from "@/lib/format";
import { firstParam, parsePage, type SearchParams } from "@/lib/pagination";
import { Pagination } from "@/components/ui/query-links";
import { cutoffTimestampOf, isClosablePeriod, isPeriodKey } from "@/lib/period";
import { TERMS } from "@/lib/constants";
import { cn } from "@/lib/utils";
import { getPlatformConfig } from "@/services/platformConfig";
import { getAccruedTotal, listPeriods, previewPeriod, type PayoutPrediction } from "@/services/settlements";

export const metadata = { title: "Tutup buku" };

function Notice({ tone, icon: Icon, children }: { tone: "amber" | "blue"; icon: typeof Info; children: ReactNode }) {
  return (
    <div
      className={cn(
        "flex gap-2.5 rounded-xl px-4 py-3 text-tremor-default",
        tone === "amber" ? "bg-amber-50 text-amber-800 ring-1 ring-inset ring-amber-200" : "bg-blue-50 text-blue-800 ring-1 ring-inset ring-blue-200",
      )}
    >
      <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
      <div>{children}</div>
    </div>
  );
}

function PredictionBadge({ prediction, payoutStatus }: { prediction: PayoutPrediction; payoutStatus: string | null }) {
  if (prediction === "PAYOUT_CREATED") {
    return (
      <Badge color={payoutStatus === "APPROVED_PAID" ? "emerald" : payoutStatus === "REJECTED" ? "red" : "blue"}>
        {payoutStatus === "APPROVED_PAID" ? "Sudah ditransfer" : payoutStatus === "REJECTED" ? "Transfer ditolak" : "Antrean transfer"}
      </Badge>
    );
  }
  if (prediction === "AUTO_PAYOUT") return <Badge color="emerald">Auto-payout</Badge>;
  if (prediction === "HAS_PENDING_PAYOUT") return <Badge color="blue">Ada transfer tertunda</Badge>;
  if (prediction === "ROLLOVER_NO_BANK") return <Badge color="amber">Rollover · belum isi rekening</Badge>;
  return <Badge color="slate">Rollover (&lt; minimal)</Badge>;
}

export default async function AdminSettlementsPage({ searchParams }: { searchParams: SearchParams }) {
  await requireRole("ADMIN");
  const [periods, accrued, cfg] = await Promise.all([listPeriods(), getAccruedTotal(), getPlatformConfig()]);

  const requested = firstParam(searchParams, "period");
  const selectedKey =
    requested && isPeriodKey(requested)
      ? requested
      : (periods.find((p) => p.closable)?.periodKey ?? periods[0]?.periodKey);
  const preview = selectedKey ? await previewPeriod(selectedKey, parsePage(searchParams)) : null;
  const selectedRow = periods.find((p) => p.periodKey === selectedKey);
  const closableCount = periods.filter((p) => p.closable).length;
  const currentIsOpen = Boolean(selectedRow?.isCurrent) && preview?.status !== "CLOSED";
  const due = selectedKey ? isClosablePeriod(selectedKey, new Date(), cfg.row.cutoffDayOfMonth) : false;
  const early = currentIsOpen && !due;
  const cutoffScheduleText = cfg.row.cutoffDayOfMonth
    ? `Tutup buku setiap tgl ${cfg.row.cutoffDayOfMonth} (23:59 WIB), target transfer tgl ${cfg.row.payoutDayOfMonth}.`
    : `Tutup buku setiap akhir bulan (23:59 WIB), target transfer tgl ${cfg.row.payoutDayOfMonth}.`;

  return (
    <>
      <PageHeader
        title={TERMS.monthlyClose}
        description={`${cutoffScheduleText} Saat ditutup, saldo >= ${formatIDR(Number(cfg.row.minWithdrawAmount))} otomatis masuk antrean Pencairan; sisanya rollover ke periode berikutnya.`}
      />

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-3">
        <KpiCard
          className="col-span-2 xl:col-span-1"
          label={TERMS.accrued}
          value={formatIDR(accrued.amount)}
          hint={`${formatInt(accrued.clippers)} clipper`}
          icon={<CalendarClock className="h-4 w-4" />}
          tone="violet"
        />
        <KpiCard
          label="Periode siap ditutup"
          value={formatInt(closableCount)}
          hint={cfg.row.autoCutoffEnabled ? "Cron otomatis aktif" : "Ditutup manual admin"}
          icon={<BookCheck className="h-4 w-4" />}
          tone={closableCount > 0 ? "amber" : "emerald"}
        />
        <KpiCard
          label={preview?.status === "CLOSED" ? "Antrean transfer periode ini" : "Estimasi auto-payout"}
          value={formatIDR(preview?.autoPayoutAmount ?? 0)}
          hint={`${formatInt(preview?.autoPayoutCount ?? 0)} transfer · ${formatInt(preview?.rolloverCount ?? 0)} rollover`}
          icon={<Banknote className="h-4 w-4" />}
          tone="emerald"
          href={preview ? `/admin/payouts?period=${preview.periodKey}` : "/admin/payouts"}
        />
      </div>

      <div className="mt-5 grid gap-4 sm:mt-6 sm:gap-6 xl:grid-cols-3">
        <Card className="h-fit">
          <CardHeader title="Daftar periode" />
          <ul className="divide-y divide-slate-100">
            {periods.map((p) => {
              const active = p.periodKey === selectedKey;
              return (
                <li key={p.periodKey}>
                  <Link
                    href={`/admin/settlements?period=${p.periodKey}`}
                    className={cn(
                      "flex items-center gap-3 px-4 py-3 transition sm:px-5",
                      active ? "bg-blue-50/70" : "hover:bg-slate-50",
                    )}
                    aria-current={active ? "page" : undefined}
                  >
                    <div className="min-w-0 flex-1">
                      <p className={cn("font-medium", active ? "text-blue-700" : "text-slate-900")}>{p.label}</p>
                      <p className="tabular text-tremor-label text-slate-500">
                        {p.status === "CLOSED"
                          ? `${formatIDR(p.settledAmount)} · ${p.payoutCount} transfer`
                          : p.unsettledAmount > 0
                            ? `${formatIDR(p.unsettledAmount)} · ${p.unsettledClippers} clipper`
                            : "Belum ada pendapatan bulanan"}
                      </p>
                      <p className="text-[11px] text-slate-400">
                        Cutoff {formatDate(p.cutoffAt)} · Transfer {formatDate(p.payoutScheduledFor)}
                      </p>
                    </div>
                    {p.status !== "OPEN" ? (
                      <StatusBadge kind="period" value={p.status} />
                    ) : p.isCurrent ? (
                      <Badge color="blue">Berjalan</Badge>
                    ) : p.closable ? (
                      <Badge color="amber" dot>
                        Siap ditutup
                      </Badge>
                    ) : (
                      <StatusBadge kind="period" value={p.status} />
                    )}
                    <ChevronRight className="h-4 w-4 shrink-0 text-slate-300" aria-hidden />
                  </Link>
                </li>
              );
            })}
          </ul>
        </Card>

        <div className="space-y-4 xl:col-span-2">
          {preview ? (
            <Card>
              <CardHeader
                title={preview.label}
                description={
                  preview.status === "CLOSED"
                    ? `${selectedRow?.closedAt ? `Ditutup ${formatDateTime(selectedRow.closedAt)}. ` : ""}${formatIDR(preview.totalAmount)} masuk saldo · ${formatInt(preview.autoPayoutCount)} antrean transfer (${formatIDR(preview.autoPayoutAmount)}).`
                    : `Cutoff ${formatDateTime(preview.cutoffAt)} · Target transfer ${formatDate(preview.payoutScheduledFor)} · ${formatIDR(preview.totalAmount)} dari ${formatInt(preview.totalViews)} views.`
                }
                action={
                  <div className="flex flex-wrap items-center justify-end gap-2">
                    <PayoutDateButton
                      periodKey={preview.periodKey}
                      label={preview.label}
                      currentAt={preview.payoutScheduledFor}
                      cutoffAt={preview.cutoffAt}
                    />
                    {preview.closable || early ? (
                      <ClosePeriodButton
                        periodKey={preview.periodKey}
                        label={preview.label}
                        amount={preview.totalAmount}
                        clippers={preview.clipperCount}
                        autoPayoutCount={preview.autoPayoutCount}
                        autoPayoutAmount={preview.autoPayoutAmount}
                        rolloverCount={preview.rolloverCount}
                        resume={preview.status === "CLOSING"}
                        disabled={preview.pendingReadings > 0 && preview.status !== "CLOSING"}
                        early={early}
                        scheduleLabel={formatDateTime(cutoffTimestampOf(preview.periodKey, cfg.row.cutoffDayOfMonth))}
                      />
                    ) : (
                      <StatusBadge kind="period" value={preview.status} />
                    )}
                  </div>
                }
              />

              <div className="space-y-3 p-4 empty:hidden sm:px-5">
                {selectedRow?.isCurrent && preview.status === "OPEN" ? (
                  <Notice tone="blue" icon={Info}>
                    {early ? (
                      <>
                        Periode ini masih berjalan sampai{" "}
                        <strong>{formatDateTime(cutoffTimestampOf(preview.periodKey, cfg.row.cutoffDayOfMonth))}</strong>. Anda bisa menunggu
                        jadwal{cfg.row.autoCutoffEnabled ? " (cron otomatis)" : ""}, atau menutup buku sekarang. Views yang disetujui setelah tutup
                        buku masuk periode berikutnya.
                      </>
                    ) : (
                      <>
                        Batas cutoff periode ini sudah lewat. Tutup buku{" "}
                        {cfg.row.autoCutoffEnabled ? "berjalan otomatis via cron, atau bisa dipicu manual di sini." : "bisa dijalankan di sini."}
                      </>
                    )}
                  </Notice>
                ) : null}
                {preview.status === "CLOSING" ? (
                  <Notice tone="amber" icon={AlertTriangle}>
                    Tutup buku periode ini belum selesai. Jalankan lagi untuk melanjutkan; clipper yang sudah diproses tidak dibayar dua kali.
                  </Notice>
                ) : null}
                {preview.pendingReadings > 0 && preview.status !== "CLOSED" ? (
                  <Notice tone="amber" icon={AlertTriangle}>
                    Masih ada {formatInt(preview.pendingReadings)} video yang views-nya belum diperiksa untuk periode ini.{" "}
                    <Link href="/admin/views" className="font-medium underline underline-offset-2">
                      Periksa di Verifikasi views
                    </Link>{" "}
                    sebelum tutup buku (cron otomatis juga menunggu antrean ini selesai).
                  </Notice>
                ) : null}
                {preview.payoutChanges.length > 0 ? (
                  <div className="rounded-xl bg-slate-50 px-4 py-3 text-tremor-label text-slate-600">
                    <p className="font-medium text-slate-800">Riwayat perubahan tanggal transfer</p>
                    <ul className="mt-1.5 space-y-2">
                      {preview.payoutChanges.map((c) => (
                        <li key={c.id}>
                          <span className="tabular">
                            {formatDate(c.fromDate)} → <span className="font-medium text-slate-800">{formatDate(c.toDate)}</span>
                          </span>{" "}
                          · {c.changedByName}, {formatDateTime(c.createdAt)}
                          <p className="text-slate-500">{c.reason}</p>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
                {preview.heldReadings > 0 && preview.status !== "CLOSED" ? (
                  <Notice tone="blue" icon={Info}>
                    {formatInt(preview.heldReadings)} video sedang ditahan. Jika disetujui setelah tutup buku, pendapatannya masuk ke periode berikutnya.
                  </Notice>
                ) : null}
              </div>

              {preview.rows.length === 0 ? (
                <EmptyState
                  title="Belum ada pendapatan di periode ini"
                  description="Pendapatan muncul di sini saat views video di kampanye bulanan disetujui atau ada saldo rollover yang siap dicairkan."
                  icon={<CalendarClock className="h-5 w-5" />}
                  className="py-10"
                />
              ) : (
                <ul className="divide-y divide-slate-100 border-t border-slate-100">
                  {preview.rows.map((r) => (
                    <li key={r.clipperId}>
                      <details className="group">
                        <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3 hover:bg-slate-50 sm:px-5 [&::-webkit-details-marker]:hidden">
                          <ChevronRight className="h-4 w-4 shrink-0 text-slate-400 transition group-open:rotate-90" aria-hidden />
                          <div className="min-w-0 flex-1">
                            <Link href={`/admin/clippers/${r.clipperId}`} className="font-medium text-slate-900 hover:text-blue-600">
                              {r.name}
                            </Link>
                            <p className="truncate text-tremor-label text-slate-500">
                              {r.campaignCount > 0
                                ? `${r.campaignCount} kampanye · ${r.submissionCount} video · ${formatInt(r.views)} views`
                                : "Saldo rollover dari periode sebelumnya"}
                              {r.walletBalance > 0 && preview.status !== "CLOSED" ? ` · saldo dompet ${formatIDR(r.walletBalance)}` : ""}
                            </p>
                          </div>
                          <PredictionBadge prediction={r.payoutPrediction} payoutStatus={r.payoutStatus} />
                          <div className="shrink-0 text-right">
                            <p className="tabular font-semibold text-slate-900">
                              {r.payoutAmount !== null
                                ? formatIDR(r.payoutAmount)
                                : preview.status !== "CLOSED" && r.projectedBalance !== r.amount
                                  ? formatIDR(r.projectedBalance)
                                  : formatIDR(r.amount)}
                            </p>
                            {preview.status !== "CLOSED" && r.projectedBalance !== r.amount ? (
                              <p className="tabular text-[11px] text-slate-400">periode ini {formatIDR(r.amount)}</p>
                            ) : null}
                          </div>
                        </summary>
                        {r.campaigns.length > 0 ? (
                          <ul className="mx-4 mb-3 space-y-1.5 rounded-xl bg-slate-50 p-3 sm:mx-5 sm:ml-12">
                            {r.campaigns.map((c) => (
                              <li key={c.campaignId} className="flex items-center justify-between gap-3 text-tremor-label">
                                <Link href={`/admin/campaigns/${c.campaignId}`} className="min-w-0 truncate text-slate-600 hover:text-blue-600">
                                  {c.title}
                                </Link>
                                <span className="tabular shrink-0 text-slate-500">
                                  {c.submissions} video · {formatInt(c.views)} views ·{" "}
                                  <span className="font-medium text-slate-800">{formatIDR(c.amount)}</span>
                                </span>
                              </li>
                            ))}
                          </ul>
                        ) : null}
                      </details>
                    </li>
                  ))}
                </ul>
              )}
              <Pagination basePath="/admin/settlements" params={searchParams} page={preview.page} pageCount={preview.pageCount} total={preview.clipperCount} />
            </Card>
          ) : (
            <Card>
              <EmptyState
                title="Belum ada kampanye bulanan"
                description="Pilih cara pembayaran bulanan saat membuat kampanye. Pendapatannya akan dikumpulkan dan ditutup di sini sesuai jadwal cutoff."
                icon={<CalendarClock className="h-5 w-5" />}
              />
            </Card>
          )}
        </div>
      </div>
    </>
  );
}
