import type { CSSProperties, ReactNode } from "react";
import { cn } from "@/lib/utils";

// SSOT loading: semua indikator muat memakai skeleton (kilau) atau TopLoader. Tidak ada spinner.

export function Skeleton({ className, style }: { className?: string; style?: CSSProperties }) {
  return <div className={cn("skeleton rounded-lg", className)} style={style} aria-hidden />;
}

/** Bar tipis di tepi atas untuk navigasi/refresh saat konten lama masih tampil. */
export function TopLoader() {
  return (
    <div
      className="pointer-events-none fixed inset-x-0 top-0 z-[60] h-0.5 overflow-hidden bg-blue-100"
      role="status"
      aria-live="polite"
    >
      <span className="sr-only">Memuat</span>
      <div className="top-loader-bar h-full w-1/3 rounded-full bg-blue-500" />
    </div>
  );
}

function SkeletonPage({ children }: { children: ReactNode }) {
  return (
    <div role="status" aria-busy="true" aria-live="polite">
      <span className="sr-only">Memuat</span>
      {children}
    </div>
  );
}

function SkCard({ className, children }: { className?: string; children?: ReactNode }) {
  return <div className={cn("rounded-2xl border border-slate-200/80 bg-white shadow-tremor-card", className)}>{children}</div>;
}

function SkCardHeader() {
  return (
    <div className="space-y-2 border-b border-slate-100 px-5 py-4">
      <Skeleton className="h-4 w-40" />
      <Skeleton className="h-3 w-56 max-w-full" />
    </div>
  );
}

function HeaderSkeleton({ action = true, eyebrow = false }: { action?: boolean; eyebrow?: boolean }) {
  return (
    <div className="mb-5 flex flex-col gap-3 sm:mb-8 sm:flex-row sm:items-end sm:justify-between sm:gap-4">
      <div className="space-y-2.5">
        {eyebrow ? <Skeleton className="h-3 w-20" /> : null}
        <Skeleton className="h-7 w-44" />
        <Skeleton className="h-4 w-72 max-w-full" />
      </div>
      {action ? <Skeleton className="h-10 w-36 rounded-xl" /> : null}
    </div>
  );
}

function KpiSkeleton() {
  return (
    <SkCard className="p-5">
      <div className="flex items-start justify-between gap-3">
        <Skeleton className="h-4 w-28" />
        <Skeleton className="h-8 w-8 rounded-lg" />
      </div>
      <Skeleton className="mt-3 h-8 w-36" />
      <Skeleton className="mt-2.5 h-3 w-44 max-w-full" />
    </SkCard>
  );
}

function KpiGrid({ count = 4 }: { count?: 3 | 4 }) {
  return (
    <div className={cn("grid gap-4 sm:grid-cols-2", count === 4 ? "xl:grid-cols-4" : "sm:grid-cols-3")}>
      {Array.from({ length: count }).map((_, i) => (
        <KpiSkeleton key={i} />
      ))}
    </div>
  );
}

const BARS = [38, 52, 44, 66, 58, 72, 48, 80, 62, 70, 54, 86, 64, 76, 60, 90, 68, 78, 56, 84, 72, 92];

function ChartSkeleton({ className = "h-56" }: { className?: string }) {
  return (
    <div className={cn("flex items-end gap-1.5", className)}>
      {BARS.map((h, i) => (
        <Skeleton key={i} className="flex-1 rounded-md" style={{ height: `${h}%` }} />
      ))}
    </div>
  );
}

function RowListSkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <ul className="divide-y divide-slate-100">
      {Array.from({ length: rows }).map((_, i) => (
        <li key={i} className="flex items-center gap-3 px-5 py-3.5">
          <Skeleton className="h-8 w-8 shrink-0 rounded-lg" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-3.5 w-3/4" />
            <Skeleton className="h-3 w-1/2" />
          </div>
          <Skeleton className="h-5 w-10 rounded-full" />
        </li>
      ))}
    </ul>
  );
}

function CampaignCardSkeleton() {
  return (
    <SkCard className="overflow-hidden">
      <Skeleton className="aspect-video w-full rounded-none" />
      <div className="space-y-3 p-4">
        <Skeleton className="h-4 w-4/5" />
        <Skeleton className="h-2 w-full rounded-full" />
        <div className="flex justify-between">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="h-3 w-16" />
        </div>
      </div>
    </SkCard>
  );
}

function CardGridSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
      {Array.from({ length: count }).map((_, i) => (
        <CampaignCardSkeleton key={i} />
      ))}
    </div>
  );
}

/** Kartu tabel: tab filter, pencarian, header kolom, baris, dan paginasi. */
export function TableCardSkeleton({
  rows = 7,
  cols = 5,
  tabs = 4,
  search = true,
}: {
  rows?: number;
  cols?: number;
  tabs?: number;
  search?: boolean;
}) {
  const grid: CSSProperties = { gridTemplateColumns: `2.2fr repeat(${Math.max(cols - 1, 1)}, minmax(0, 1fr))` };
  return (
    <SkCard className="overflow-hidden">
      <div className="flex flex-col gap-2 border-b border-slate-200 px-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex gap-2 overflow-hidden py-2.5 sm:pt-2.5">
          {Array.from({ length: tabs }).map((_, i) => (
            <Skeleton key={i} className="h-8 w-24 shrink-0 rounded-full" />
          ))}
        </div>
        {search ? <Skeleton className="mb-2.5 h-9 w-full rounded-xl sm:mb-0 sm:w-72" /> : null}
      </div>
      <div className="hidden gap-4 border-b border-slate-100 bg-slate-50/80 px-4 py-3.5 md:grid" style={grid}>
        {Array.from({ length: cols }).map((_, i) => (
          <Skeleton key={i} className={cn("h-3 w-16", i === cols - 1 && cols > 2 && "justify-self-end")} />
        ))}
      </div>
      {/* HP: baris tampil sebagai kartu bertumpuk, sama seperti tabel responsif aslinya. */}
      <div className="divide-y divide-slate-100 md:hidden">
        {Array.from({ length: Math.min(rows, 5) }).map((_, r) => (
          <div key={r} className="space-y-2.5 px-4 py-3">
            <div className="flex items-center gap-2.5">
              <Skeleton className="h-7 w-7 shrink-0 rounded-lg" />
              <div className="flex-1 space-y-1.5">
                <Skeleton className="h-3.5 w-4/5" />
                <Skeleton className="h-3 w-3/5" />
              </div>
            </div>
            {Array.from({ length: Math.min(Math.max(cols - 1, 1), 3) }).map((_, c) => (
              <div key={c} className="flex items-center justify-between">
                <Skeleton className="h-3 w-16" />
                <Skeleton className="h-3.5 w-24" />
              </div>
            ))}
          </div>
        ))}
      </div>
      <div className="hidden divide-y divide-slate-100 md:block">
        {Array.from({ length: rows }).map((_, r) => (
          <div key={r} className="grid items-center gap-4 px-4 py-3.5" style={grid}>
            <div className="flex items-center gap-2.5">
              <Skeleton className="h-7 w-7 shrink-0 rounded-lg" />
              <div className="flex-1 space-y-1.5">
                <Skeleton className="h-3.5 w-4/5" />
                <Skeleton className="h-3 w-3/5" />
              </div>
            </div>
            {Array.from({ length: cols - 1 }).map((_, c) => (
              <Skeleton key={c} className={cn("h-4", c === cols - 2 && cols > 2 ? "w-16 justify-self-end" : c === 0 ? "w-20 rounded-full" : "w-3/4")} />
            ))}
          </div>
        ))}
      </div>
      <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3">
        <Skeleton className="h-3 w-40" />
        <div className="flex gap-2">
          <Skeleton className="h-10 w-24 rounded-lg sm:h-8" />
          <Skeleton className="h-10 w-24 rounded-lg sm:h-8" />
        </div>
      </div>
    </SkCard>
  );
}

/** Halaman daftar: header + kartu tabel. */
export function TablePageSkeleton(props: { rows?: number; cols?: number; tabs?: number; search?: boolean; action?: boolean }) {
  const { action, ...table } = props;
  return (
    <SkeletonPage>
      <HeaderSkeleton action={action ?? false} />
      <TableCardSkeleton {...table} />
    </SkeletonPage>
  );
}

/** Ringkasan: admin (KPI, grafik, donut, 3 daftar) atau clipper (onboarding, KPI, grafik, video, kampanye). */
export function OverviewSkeleton({ variant }: { variant: "admin" | "clipper" }) {
  return (
    <SkeletonPage>
      <HeaderSkeleton />
      {variant === "clipper" ? (
        <SkCard className="mb-6">
          <SkCardHeader />
          <div className="grid divide-y divide-slate-100 md:grid-cols-3 md:divide-x md:divide-y-0">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="flex gap-3 px-5 py-4">
                <Skeleton className="h-5 w-5 shrink-0 rounded-full" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-3.5 w-3/4" />
                  <Skeleton className="h-3 w-full" />
                </div>
              </div>
            ))}
          </div>
        </SkCard>
      ) : null}
      <KpiGrid />
      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <SkCard className="xl:col-span-2">
          <SkCardHeader />
          <div className="p-5">
            <ChartSkeleton />
          </div>
        </SkCard>
        <SkCard>
          <SkCardHeader />
          {variant === "admin" ? (
            <div className="space-y-4 p-5">
              <Skeleton className="mx-auto h-36 w-36 rounded-full" />
              <div className="space-y-2.5">
                <Skeleton className="h-3.5 w-full" />
                <Skeleton className="h-3.5 w-full" />
                <Skeleton className="h-3.5 w-full" />
              </div>
            </div>
          ) : (
            <RowListSkeleton rows={4} />
          )}
        </SkCard>
      </div>
      {variant === "admin" ? (
        <div className="mt-6 grid gap-6 lg:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => (
            <SkCard key={i}>
              <SkCardHeader />
              <RowListSkeleton rows={3} />
            </SkCard>
          ))}
        </div>
      ) : (
        <div className="mt-8">
          <Skeleton className="mb-4 h-5 w-40" />
          <CardGridSkeleton count={3} />
        </div>
      )}
    </SkeletonPage>
  );
}

/** Halaman daftar kampanye untuk clipper: header, pencarian, kisi kartu. */
export function CardGridPageSkeleton() {
  return (
    <SkeletonPage>
      <HeaderSkeleton action={false} />
      <Skeleton className="mb-5 h-9 w-full rounded-xl sm:w-72" />
      <CardGridSkeleton />
    </SkeletonPage>
  );
}

/** Halaman detail: breadcrumb, KPI, kartu utama, dan kartu samping. */
export function DetailPageSkeleton() {
  return (
    <SkeletonPage>
      <HeaderSkeleton eyebrow />
      <KpiGrid />
      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <SkCard className="overflow-hidden xl:col-span-2">
          <Skeleton className="aspect-[4/1] w-full rounded-none" />
          <SkCardHeader />
          <div className="space-y-6 p-5">
            <div className="space-y-2.5">
              <Skeleton className="h-3 w-32" />
              <Skeleton className="h-3.5 w-full" />
              <Skeleton className="h-3.5 w-11/12" />
              <Skeleton className="h-3.5 w-3/4" />
            </div>
            <div className="grid gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="space-y-2">
                  <Skeleton className="h-3 w-20" />
                  <Skeleton className="h-4 w-28" />
                </div>
              ))}
            </div>
          </div>
        </SkCard>
        <div className="space-y-6">
          <SkCard>
            <SkCardHeader />
            <div className="space-y-3 p-5">
              <Skeleton className="h-4 w-40" />
              <Skeleton className="h-4 w-32" />
            </div>
          </SkCard>
          <SkCard>
            <SkCardHeader />
            <RowListSkeleton rows={4} />
          </SkCard>
        </div>
      </div>
    </SkeletonPage>
  );
}

function FormFieldsSkeleton({ fields = 4 }: { fields?: number }) {
  return (
    <div className="grid gap-4 p-5 sm:grid-cols-2">
      {Array.from({ length: fields }).map((_, i) => (
        <div key={i} className="space-y-2">
          <Skeleton className="h-3.5 w-28" />
          <Skeleton className="h-10 w-full rounded-xl" />
        </div>
      ))}
    </div>
  );
}

/** Halaman formulir / pengaturan: header dan beberapa kartu isian. */
export function FormPageSkeleton({ cards = 2 }: { cards?: number }) {
  return (
    <SkeletonPage>
      <HeaderSkeleton action={false} />
      <div className="max-w-4xl space-y-6">
        {Array.from({ length: cards }).map((_, i) => (
          <SkCard key={i}>
            <SkCardHeader />
            <FormFieldsSkeleton fields={i === 0 ? 4 : 2} />
            <div className="flex justify-end border-t border-slate-100 px-5 py-3">
              <Skeleton className="h-10 w-32 rounded-xl" />
            </div>
          </SkCard>
        ))}
      </div>
    </SkeletonPage>
  );
}

/** Dompet clipper: kartu hero saldo, 3 KPI, jadwal pencairan, dan riwayat. */
export function WalletPageSkeleton() {
  return (
    <SkeletonPage>
      <HeaderSkeleton action={false} />
      <div className="space-y-2.5 sm:space-y-4">
        <SkCard className="p-4 sm:p-5">
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-2">
              <Skeleton className="h-3.5 w-24" />
              <Skeleton className="h-8 w-44" />
            </div>
            <Skeleton className="h-6 w-24 rounded-full" />
          </div>
          <Skeleton className="mt-3 h-3 w-64 max-w-full" />
        </SkCard>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-4">
          <div className="col-span-2 sm:col-span-1">
            <KpiSkeleton />
          </div>
          <KpiSkeleton />
          <KpiSkeleton />
        </div>
      </div>
      <div className="mt-4 grid gap-4 sm:mt-6 sm:gap-6 xl:grid-cols-3">
        <SkCard className="h-fit">
          <SkCardHeader />
          <div className="space-y-4 p-4 sm:p-5">
            <Skeleton className="h-24 w-full rounded-xl" />
            <Skeleton className="h-20 w-full rounded-xl" />
            <Skeleton className="h-12 w-full rounded-xl" />
          </div>
        </SkCard>
        <div className="xl:col-span-2">
          <TableCardSkeleton rows={6} cols={3} tabs={3} search={false} />
        </div>
      </div>
    </SkeletonPage>
  );
}

/** Cadangan umum untuk rute tanpa skeleton khusus. */
export function PageSkeleton() {
  return (
    <SkeletonPage>
      <HeaderSkeleton action={false} />
      <KpiGrid />
      <SkCard className="mt-6">
        <SkCardHeader />
        <div className="p-5">
          <ChartSkeleton className="h-64" />
        </div>
      </SkCard>
    </SkeletonPage>
  );
}

/** Bagian di dalam layout Analitik (tanpa header ulang karena header & tab sudah dirender layout). */
export function AnalyticsSectionSkeleton() {
  return (
    <SkeletonPage>
      <SkCard className="mb-4 p-3.5 sm:mb-6 sm:p-5">
        <div className="flex flex-col gap-2.5 md:flex-row md:items-center md:justify-between">
          <Skeleton className="h-10 w-full rounded-xl md:h-9 md:w-64" />
          <Skeleton className="h-10 w-full rounded-xl md:h-9 md:w-52" />
        </div>
      </SkCard>
      <div className="grid grid-cols-2 gap-2.5 sm:gap-4 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <KpiSkeleton key={i} />
        ))}
      </div>
      <div className="mt-4 sm:mt-6">
        <TableCardSkeleton rows={6} cols={5} tabs={0} search={false} />
      </div>
    </SkeletonPage>
  );
}

/** Halaman Performa clipper: header, toolbar filter, 4 KPI, grafik, dan tabel. */
export function PerformancePageSkeleton() {
  return (
    <SkeletonPage>
      <HeaderSkeleton action={false} />
      <SkCard className="mb-4 p-3.5 sm:mb-6 sm:p-5">
        <div className="flex flex-col gap-2.5 md:flex-row md:items-center md:justify-between">
          <Skeleton className="h-10 w-full rounded-xl md:h-9 md:w-64" />
          <Skeleton className="h-10 w-full rounded-xl md:h-9 md:w-52" />
        </div>
      </SkCard>
      <div className="grid grid-cols-2 gap-2.5 sm:gap-4 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <KpiSkeleton key={i} />
        ))}
      </div>
      <SkCard className="mt-4 sm:mt-6">
        <SkCardHeader />
        <div className="p-4 sm:p-5">
          <ChartSkeleton />
        </div>
      </SkCard>
      <div className="mt-4 sm:mt-6">
        <TableCardSkeleton rows={5} cols={4} tabs={0} search={false} />
      </div>
    </SkeletonPage>
  );
}
