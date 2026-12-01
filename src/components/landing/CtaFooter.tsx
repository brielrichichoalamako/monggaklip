import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Logo } from "@/components/ui/brand";
import type { BrandView, LandingContent } from "@/lib/siteContent/schema";
import { RichTitle } from "./Highlight";

export function Cta({ content }: { content: LandingContent["cta"] }) {
  return (
    <section className="px-4 py-12 sm:px-6 sm:py-24">
      <div className="relative mx-auto max-w-6xl overflow-hidden rounded-3xl bg-gradient-to-br from-blue-600 via-blue-600 to-indigo-600 px-5 py-12 text-center sm:px-12 sm:py-20">
        <div className="absolute -left-16 -top-16 h-64 w-64 rounded-full bg-white/10" />
        <div className="absolute -bottom-20 -right-10 h-72 w-72 rounded-full bg-sky-300/20" />
        <div className="relative">
          <h2 className="mx-auto max-w-xl text-balance text-2xl font-semibold tracking-tight text-white xs:text-3xl sm:text-5xl">
            <RichTitle text={content.title} tone="dark" />
          </h2>
          <p className="mt-4 text-blue-100">{content.description}</p>
          <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link
              href="/register"
              className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-white px-6 sm:h-11 sm:w-auto text-sm font-medium text-blue-700 shadow-lg shadow-blue-900/20 transition hover:bg-blue-50"
            >
              {content.primary} <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
            <Link
              href="/login"
              className="inline-flex h-12 w-full items-center justify-center rounded-xl px-6 text-sm font-medium text-white ring-1 sm:h-11 sm:w-auto ring-inset ring-white/40 transition hover:bg-white/10"
            >
              {content.secondary}
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

export function Footer({ content, loginLabel, brand }: { content: LandingContent["footer"]; loginLabel: string; brand: BrandView }) {
  return (
    <footer className="border-t border-slate-200">
      <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 py-10 sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div>
          <Logo brand={brand} />
          <p className="mt-2 text-sm text-slate-500">{content.tagline}</p>
        </div>
        <nav className="flex flex-wrap gap-x-6 gap-y-1 text-sm text-slate-500" aria-label="Footer">
          {content.links.map((l) => (
            <a key={l.href} href={l.href} className="py-2 hover:text-slate-900">
              {l.label}
            </a>
          ))}
          <Link href="/login" className="py-2 hover:text-slate-900">
            {loginLabel}
          </Link>
        </nav>
      </div>
      <p className="border-t border-slate-100 py-5 text-center text-xs text-slate-400">
        © {new Date().getFullYear()} {content.copyright}
      </p>
    </footer>
  );
}
