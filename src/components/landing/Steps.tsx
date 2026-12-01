import { BadgeCheck, CheckCircle2, Link2, UserRound, Wallet } from "lucide-react";
import { PlatformIcon } from "@/components/ui/brand";
import type { LandingContent } from "@/lib/siteContent/schema";
import { siteImageUrl } from "@/lib/siteContent/resolve";
import { SectionHeader } from "./SectionHeader";

type Art = LandingContent["steps"]["art"];

function JoinArt(_: { art: Art }) {
  return (
    <div className="w-full max-w-[220px] rounded-xl border border-slate-200 bg-white p-4 shadow-tremor-card">
      <div className="flex items-center gap-3">
        <span className="flex h-9 w-9 items-center justify-center rounded-full bg-blue-100 text-blue-600">
          <UserRound className="h-4 w-4" />
        </span>
        <div className="flex-1 space-y-1.5">
          <div className="h-2 w-20 rounded-full bg-slate-200" />
          <div className="h-2 w-14 rounded-full bg-slate-100" />
        </div>
        <BadgeCheck className="h-5 w-5 text-emerald-500" />
      </div>
      <div className="mt-4 flex items-center gap-2 text-slate-400">
        <PlatformIcon platform="TIKTOK" className="h-4 w-4" />
        <PlatformIcon platform="INSTAGRAM" className="h-4 w-4" />
        <PlatformIcon platform="YOUTUBE" className="h-4 w-4" />
      </div>
      <div className="mt-4 h-8 rounded-lg bg-blue-600" />
    </div>
  );
}

function PostArt({ art }: { art: Art }) {
  return (
    <div className="w-full max-w-[220px] space-y-2.5">
      <div className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white p-3 shadow-tremor-card">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
          <Link2 className="h-4 w-4" />
        </span>
        <div className="h-2 flex-1 rounded-full bg-slate-200" />
      </div>
      <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-3 shadow-tremor-card">
        <div className="flex items-center gap-2 text-slate-500">
          <PlatformIcon platform="TIKTOK" className="h-4 w-4" />
          <div className="h-2 w-14 rounded-full bg-slate-100" />
        </div>
        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
          <CheckCircle2 className="h-3 w-3" /> {art.approved}
        </span>
      </div>
    </div>
  );
}

function EarnArt({ art }: { art: Art }) {
  return (
    <div className="w-full max-w-[220px] rounded-xl border border-slate-200 bg-white p-4 shadow-tremor-card">
      <div className="flex items-center gap-2 text-xs text-slate-500">
        <Wallet className="h-3.5 w-3.5 text-blue-600" /> {art.balanceLabel}
      </div>
      <p className="tabular mt-1.5 text-2xl font-semibold tracking-tight text-slate-900">{art.balanceValue}</p>
      <div className="mt-3 flex h-10 items-end gap-1.5">
        {[30, 45, 38, 60, 52, 78, 100].map((h, i) => (
          <span key={i} className="flex-1 rounded-sm bg-blue-500/80" style={{ height: `${h}%`, opacity: 0.35 + i * 0.1 }} />
        ))}
      </div>
      <div className="mt-3 flex h-8 items-center justify-center rounded-lg bg-slate-900 text-xs font-medium text-white">{art.withdraw}</div>
    </div>
  );
}

const ART = { join: JoinArt, post: PostArt, earn: EarnArt } as const;

export function Steps({ content }: { content: LandingContent["steps"] }) {
  return (
    <section id="cara-kerja" className="scroll-mt-20">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-24">
        <SectionHeader eyebrow={content.eyebrow} title={content.title} />
        <ol className="mt-8 grid gap-4 sm:mt-12 sm:gap-5 md:grid-cols-3">
          {content.items.map((s, i) => {
            const Art = ART[s.id];
            const image = siteImageUrl(s.imageKey);
            return (
              <li key={s.id} className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-tremor-card">
                <div className="flex h-44 items-center justify-center overflow-hidden sm:h-52 bg-gradient-to-b from-slate-50 to-blue-50/60 px-6 data-[image=true]:px-0" data-image={image ? "true" : "false"}>
                  {image ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={image} alt={s.title} className="h-full w-full object-cover" loading="lazy" />
                  ) : (
                    <span aria-hidden className="flex w-full justify-center">
                      <Art art={content.art} />
                    </span>
                  )}
                </div>
                <div className="p-5 sm:p-6">
                  <span className="tabular flex h-7 w-7 items-center justify-center rounded-full bg-blue-600 text-xs font-semibold text-white">{i + 1}</span>
                  <h3 className="mt-3 text-lg sm:mt-4 font-semibold tracking-tight text-slate-900">{s.title}</h3>
                  <p className="mt-1.5 text-sm text-slate-500">{s.body}</p>
                </div>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
