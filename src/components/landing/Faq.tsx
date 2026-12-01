import { ChevronDown } from "lucide-react";
import type { LandingContent } from "@/lib/siteContent/schema";
import { SectionHeader } from "./SectionHeader";

export function Faq({ content, items }: { content: Pick<LandingContent["faq"], "eyebrow" | "title">; items: { q: string; a: string }[] }) {
  return (
    <section id="faq" className="scroll-mt-20 bg-slate-50">
      <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 sm:py-24">
        <SectionHeader eyebrow={content.eyebrow} title={content.title} />
        <div className="mt-8 space-y-2.5 sm:mt-10 sm:space-y-3">
          {items.map((f) => (
            <details
              key={f.q}
              className="group rounded-2xl border border-slate-200 bg-white px-4 py-3.5 shadow-tremor-input sm:px-5 sm:py-4 transition open:shadow-tremor-card [&_summary::-webkit-details-marker]:hidden"
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 min-h-[2.75rem] font-medium text-slate-900">
                {f.q}
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-100 text-slate-500 transition group-open:rotate-180 group-open:bg-blue-50 group-open:text-blue-600">
                  <ChevronDown className="h-4 w-4" aria-hidden />
                </span>
              </summary>
              <p className="mt-3 pr-2 text-sm leading-6 text-slate-500 sm:pr-10">{f.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
