import { FileCheck2, RefreshCcw, ShieldCheck, Wallet } from "lucide-react";
import type { LandingContent } from "@/lib/siteContent/schema";
import { SectionHeader } from "./SectionHeader";

const ICONS = { pay: Wallet, views: RefreshCcw, proof: FileCheck2, safe: ShieldCheck } as const;

export function Benefits({ content }: { content: LandingContent["benefits"] }) {
  return (
    <section className="bg-slate-50">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-24">
        <SectionHeader eyebrow={content.eyebrow} title={content.title} />
        <div className="mt-8 grid gap-3 sm:mt-12 sm:grid-cols-2 sm:gap-4 lg:grid-cols-4">
          {content.items.map((b) => {
            const Icon = ICONS[b.id];
            return (
              <div key={b.id} className="flex gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-tremor-card sm:block sm:p-6">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                  <Icon className="h-5 w-5" aria-hidden />
                </span>
                <div className="min-w-0">
                  <h3 className="font-semibold tracking-tight text-slate-900 sm:mt-5">{b.title}</h3>
                  <p className="mt-1 text-sm text-slate-500 sm:mt-1.5">{b.body}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
