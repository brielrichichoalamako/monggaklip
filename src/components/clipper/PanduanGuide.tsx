"use client";

import Link from "next/link";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import * as RadixDialog from "@radix-ui/react-dialog";
import { ArrowRight, BadgeCheck, Check, CircleHelp, CreditCard, Film, Sparkles, Wallet, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Versi kunci: ubah angkanya bila isi panduan berubah besar, supaya clipper melihatnya lagi sekali. */
const STORAGE_KEY = "mk-panduan-clipper-v1";

type GuideStep = {
  icon: LucideIcon;
  title: string;
  summary: string;
  points: string[];
  cta?: { label: string; href: string };
};

const GUIDE_STEPS: GuideStep[] = [
  {
    icon: Sparkles,
    title: "Selamat datang",
    summary: "5 langkah singkat. Buka lagi kapan saja lewat ikon tanda tanya di bagian atas.",
    points: [
      "Pilih kampanye yang aktif.",
      "Buat klip dari bahan yang disediakan.",
      "Setor link video, views dipantau otomatis.",
      "Pendapatan masuk ke saldo, lalu bisa ditarik.",
    ],
  },
  {
    icon: CreditCard,
    title: "Isi rekening tujuan",
    summary: "Tujuan transfer saat Anda menarik saldo.",
    points: ["Isi di Pengaturan, bagian Rekening pembayaran.", "Tanpa rekening, saldo belum bisa ditarik. Bisa diisi nanti."],
    cta: { label: "Isi rekening", href: "/dashboard/settings#rekening" },
  },
  {
    icon: BadgeCheck,
    title: "Verifikasi akun sosmed",
    summary: "Video hanya bisa disetor dari akun terverifikasi.",
    points: [
      "Tambahkan akun TikTok, Instagram Reels, YouTube Shorts, atau Facebook Reels.",
      "Tempel kode verifikasi (MK-123456) di bio akun.",
      "Admin memeriksa bio, biasanya dalam 1x24 jam.",
    ],
    cta: { label: "Tambah akun", href: "/dashboard/settings#akun-sosmed" },
  },
  {
    icon: Film,
    title: "Setor video",
    summary: "Setiap kampanye menyediakan bahan video.",
    points: [
      "Pilih kampanye, lalu Unduh bahan video.",
      "Edit jadi klip dan unggah ke akun terverifikasi.",
      "Tempel link di form Setor video, views langsung dicek.",
    ],
    cta: { label: "Lihat kampanye", href: "/dashboard/campaigns" },
  },
  {
    icon: Wallet,
    title: "Pendapatan dan penarikan",
    summary: "Cara bayar berbeda tiap kampanye.",
    points: [
      "Per video: langsung masuk saldo setelah views diperiksa.",
      "Bulanan: masuk saldo setelah admin tutup buku di awal bulan berikutnya.",
      "Tarik saldo di Dompet, diproses admin 1-2 hari kerja.",
    ],
    cta: { label: "Buka dompet", href: "/dashboard/wallet" },
  },
];

const PanduanContext = createContext<{ openGuide: () => void } | null>(null);

/**
 * Menyimpan state panduan untuk seluruh shell clipper, supaya ikon di top bar HP dan di sidebar
 * desktop membuka satu layar yang sama. Terbuka otomatis sekali (localStorage, tanpa perubahan database).
 */
export function PanduanProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    try {
      if (!window.localStorage.getItem(STORAGE_KEY)) {
        window.localStorage.setItem(STORAGE_KEY, new Date().toISOString());
        setOpen(true);
      }
    } catch {
      // localStorage tidak tersedia (misalnya dibatasi browser): panduan tetap bisa dibuka lewat ikon.
    }
  }, []);

  const openGuide = useCallback(() => setOpen(true), []);
  const value = useMemo(() => ({ openGuide }), [openGuide]);

  return (
    <PanduanContext.Provider value={value}>
      {children}
      <GuideScreen open={open} onOpenChange={setOpen} />
    </PanduanContext.Provider>
  );
}

/** Ikon pembuka panduan. Tidak tampil di luar PanduanProvider (mis. shell admin). */
export function PanduanTrigger({ className }: { className?: string }) {
  const ctx = useContext(PanduanContext);
  if (!ctx) return null;
  return (
    <button
      type="button"
      onClick={ctx.openGuide}
      aria-label="Buka panduan"
      title="Panduan"
      className={cn(
        "flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-slate-600 ring-1 ring-slate-200 transition-colors hover:bg-slate-50 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500",
        className,
      )}
    >
      <CircleHelp className="h-5 w-5" aria-hidden />
    </button>
  );
}

function GuideScreen({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <RadixDialog.Root open={open} onOpenChange={onOpenChange}>
      <RadixDialog.Portal>
        <RadixDialog.Overlay className="fixed inset-0 z-50 hidden bg-slate-900/40 backdrop-blur-[2px] sm:block" />
        <RadixDialog.Content
          onOpenAutoFocus={(e) => e.preventDefault()}
          className={cn(
            // HP (default): layar penuh ala intro aplikasi.
            "fixed inset-0 z-50 flex w-full flex-col overflow-hidden bg-white focus:outline-none",
            // >= sm: kartu di tengah layar dengan tinggi tetap.
            "sm:inset-auto sm:left-1/2 sm:top-1/2 sm:h-[min(640px,90dvh)] sm:w-[calc(100%-2rem)] sm:max-w-md sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-3xl sm:border sm:border-slate-200 sm:shadow-xl",
          )}
        >
          <RadixDialog.Title className="sr-only">Panduan Mongga Klip</RadixDialog.Title>
          <RadixDialog.Description className="sr-only">
            {GUIDE_STEPS.length} langkah memulai sebagai clipper. Geser atau tekan Lanjut untuk pindah langkah.
          </RadixDialog.Description>
          <GuideSlides onClose={() => onOpenChange(false)} />
        </RadixDialog.Content>
      </RadixDialog.Portal>
    </RadixDialog.Root>
  );
}

/** Isi layar panduan. Dipasang ulang setiap kali dibuka, jadi selalu mulai dari langkah pertama. */
function GuideSlides({ onClose }: { onClose: () => void }) {
  const trackRef = useRef<HTMLDivElement>(null);
  const primaryRef = useRef<HTMLButtonElement>(null);
  const [active, setActive] = useState(0);
  const last = GUIDE_STEPS.length - 1;

  // Fokus ke tombol utama, bukan "Lewati", agar Enter tidak menutup panduan tanpa sengaja.
  useEffect(() => primaryRef.current?.focus(), []);

  function goTo(index: number) {
    const track = trackRef.current;
    if (!track) return;
    const target = Math.max(0, Math.min(index, last));
    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    track.scrollTo({ left: target * track.clientWidth, behavior: reduceMotion ? "auto" : "smooth" });
    setActive(target);
  }

  return (
    <div
      className="flex min-h-0 flex-1 flex-col"
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") goTo(active + 1);
        if (e.key === "ArrowLeft") goTo(active - 1);
      }}
    >
      {/* Atas: posisi langkah dan Lewati */}
      <div className="pt-safe shrink-0">
        <div className="flex h-14 items-center justify-between px-4 sm:px-6">
          <span className="tabular text-sm font-medium text-slate-400">
            {active + 1}/{GUIDE_STEPS.length}
          </span>
          <RadixDialog.Close className="-mr-2 inline-flex h-11 items-center rounded-full px-3 text-sm font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-800">
            Lewati
          </RadixDialog.Close>
        </div>
      </div>

      {/* Tengah: kartu geser (scroll-snap native). Tiap kartu bisa digulir vertikal bila layar pendek. */}
      <div
        ref={trackRef}
        className="snap-row min-h-0 flex-1 overscroll-x-contain"
        onScroll={(e) => {
          const track = e.currentTarget;
          if (track.clientWidth > 0) setActive(Math.round(track.scrollLeft / track.clientWidth));
        }}
      >
        {GUIDE_STEPS.map((step, i) => {
          const Icon = step.icon;
          return (
            <section
              key={step.title}
              aria-roledescription="slide"
              aria-label={`Langkah ${i + 1} dari ${GUIDE_STEPS.length}: ${step.title}`}
              className="flex w-full shrink-0 snap-always flex-col overflow-y-auto px-6 sm:px-8"
            >
              {/* my-auto: terpusat vertikal di layar tinggi, tetap bisa digulir di layar pendek. */}
              <div className="mx-auto my-auto w-full max-w-sm py-4">
                <div className="mx-auto flex h-28 w-28 items-center justify-center rounded-full bg-gradient-to-b from-blue-50 to-blue-100/70">
                  <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-blue-600 text-white shadow-lg shadow-blue-600/25">
                    <Icon className="h-8 w-8" aria-hidden />
                  </span>
                </div>

                <h2 className="mt-5 text-balance text-center text-2xl font-semibold tracking-tight text-slate-900">{step.title}</h2>
                <p className="mt-2 text-balance text-center text-[15px] leading-relaxed text-slate-500">{step.summary}</p>

                <ul className="mt-6 space-y-3">
                  {step.points.map((point) => (
                    <li key={point} className="flex gap-3 text-[15px] leading-snug text-slate-700">
                      <span className="mt-px flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                        <Check className="h-3 w-3" aria-hidden />
                      </span>
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>

                {step.cta ? (
                  <div className="mt-5 text-center">
                    <Link
                      href={step.cta.href}
                      onClick={onClose}
                      className="inline-flex min-h-11 items-center gap-1 text-[15px] font-medium text-blue-600 hover:underline"
                    >
                      {step.cta.label} <ArrowRight className="h-4 w-4" aria-hidden />
                    </Link>
                  </div>
                ) : null}
              </div>
            </section>
          );
        })}
      </div>

      {/* Bawah: titik progres dan tombol utama selebar layar, aman dari home indicator. */}
      <div className="pb-safe shrink-0">
        <div className="px-6 pb-4 pt-2 sm:px-8 sm:pb-6">
          <div className="flex justify-center" role="group" aria-label="Pilih langkah">
            {GUIDE_STEPS.map((step, i) => (
              <button
                key={step.title}
                type="button"
                onClick={() => goTo(i)}
                aria-label={`Langkah ${i + 1}: ${step.title}`}
                aria-current={i === active ? "step" : undefined}
                className="flex h-8 items-center px-1"
              >
                <span className={cn("block h-2 rounded-full transition-all", i === active ? "w-6 bg-blue-600" : "w-2 bg-slate-300")} />
              </button>
            ))}
          </div>
          <Button ref={primaryRef} size="lg" className="mt-3 w-full" onClick={active === last ? onClose : () => goTo(active + 1)}>
            {active === last ? (
              "Mulai"
            ) : (
              <>
                Lanjut <ArrowRight className="h-4 w-4" aria-hidden />
              </>
            )}
          </Button>
        </div>
      </div>
    </div>
  );
}
