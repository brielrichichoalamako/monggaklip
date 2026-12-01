import { Eye, Heart, MessageCircle, Play, Share2, TrendingUp, Wallet } from "lucide-react";
import { PlatformIcon } from "@/components/ui/brand";
import { siteImageUrl } from "@/lib/siteContent/resolve";
import type { LandingContent } from "@/lib/siteContent/schema";

/**
 * Mockup HP di hero. Layar berisi gambar unggahan admin; jika kosong, ilustrasi bawaan.
 * Kartu saldo dan views melayang di atasnya, teksnya bisa diubah admin.
 */
export function HeroVisual({ hero }: { hero: LandingContent["hero"] }) {
  const mockup = siteImageUrl(hero.mockupKey);
  const v = hero.visual;
  return (
    <div className="relative mx-auto w-full max-w-[420px] select-none">
      {/* Cahaya latar */}
      <div className="absolute inset-0 -z-10 m-auto h-[320px] w-[320px] rounded-full bg-gradient-to-tr sm:h-[420px] sm:w-[420px] from-blue-200/70 via-indigo-100/70 to-sky-100/70 blur-3xl" />

      {/* HP */}
      <div className="relative mx-auto h-[380px] w-[196px] rounded-[2.2rem] border border-slate-200 bg-white p-2 shadow-[0_30px_60px_-20px_rgba(37,99,235,0.35)] xs:h-[420px] xs:w-[216px] sm:h-[500px] sm:w-[256px] sm:rounded-[2.6rem]">
        <div className="relative h-full w-full overflow-hidden rounded-[2.1rem] bg-gradient-to-br from-blue-600 via-indigo-500 to-sky-400">
          {mockup ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={mockup} alt="Tampilan aplikasi" className="absolute inset-0 h-full w-full object-cover" />
          ) : null}
          <div className="absolute left-1/2 top-2 z-10 h-4 w-16 -translate-x-1/2 rounded-full bg-slate-900/80" />
          {mockup ? null : (
            <>
          <div className="absolute -right-10 top-24 h-44 w-44 rounded-full bg-white/15" />
          <div className="absolute -left-12 bottom-24 h-40 w-40 rounded-full bg-sky-200/25" />

          <div className="absolute inset-0 flex items-center justify-center">
            <span className="flex h-16 w-16 items-center justify-center rounded-full bg-white/25 backdrop-blur-sm ring-1 ring-white/50">
              <Play className="ml-1 h-7 w-7 fill-white text-white" />
            </span>
          </div>

          <div className="absolute right-3 top-1/2 flex -translate-y-1/2 flex-col items-center gap-4 text-white">
            <Heart className="h-5 w-5" />
            <MessageCircle className="h-5 w-5" />
            <Share2 className="h-5 w-5" />
          </div>

          <div className="absolute inset-x-4 bottom-5">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-semibold text-slate-900">
              <Eye className="h-3 w-3 text-blue-600" /> {v.viewsBadge}
            </span>
            <div className="mt-3 h-2 w-3/4 rounded-full bg-white/60" />
            <div className="mt-2 h-2 w-1/2 rounded-full bg-white/35" />
          </div>
            </>
          )}
        </div>
      </div>

      {/* Kartu saldo */}
      <div className="absolute -left-2 bottom-28 hidden w-48 rounded-2xl border border-slate-200 bg-white p-4 shadow-xl shadow-slate-900/5 motion-safe:animate-float sm:block lg:-left-10">
        <div className="flex items-center gap-2 text-xs text-slate-500">
          <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
            <Wallet className="h-3.5 w-3.5" />
          </span>
          {v.balanceLabel}
        </div>
        <p className="tabular mt-2 text-xl font-semibold tracking-tight text-slate-900">{v.balanceValue}</p>
        <svg viewBox="0 0 160 40" className="mt-2 h-9 w-full" fill="none">
          <defs>
            <linearGradient id="hv-spark" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" stopColor="#3b82f6" stopOpacity="0.3" />
              <stop offset="1" stopColor="#3b82f6" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path d="M0 34 C20 32 28 24 48 26 S80 14 100 16 S132 6 160 4 V40 H0 Z" fill="url(#hv-spark)" />
          <path d="M0 34 C20 32 28 24 48 26 S80 14 100 16 S132 6 160 4" stroke="#2563eb" strokeWidth="2" strokeLinecap="round" />
        </svg>
      </div>

      {/* Kartu views */}
      <div className="absolute -right-2 top-16 hidden rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xl shadow-slate-900/5 motion-safe:animate-float-slow sm:block lg:-right-8">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
            <TrendingUp className="h-4 w-4" />
          </span>
          <div>
            <p className="tabular text-sm font-semibold text-slate-900">{v.todayViews}</p>
            <p className="text-[11px] text-slate-500">{v.todayLabel}</p>
          </div>
        </div>
        <div className="mt-3 flex items-center gap-2 text-slate-500">
          <PlatformIcon platform="TIKTOK" className="h-3.5 w-3.5" />
          <PlatformIcon platform="INSTAGRAM" className="h-3.5 w-3.5" />
          <PlatformIcon platform="YOUTUBE" className="h-3.5 w-3.5" />
        </div>
      </div>
    </div>
  );
}
