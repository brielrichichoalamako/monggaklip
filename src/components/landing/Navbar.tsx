"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Menu, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/ui/brand";
import { cn } from "@/lib/utils";
import type { LandingContent } from "@/lib/siteContent/schema";
import type { BrandView } from "@/lib/siteContent/schema";

export function Navbar({ nav, brand }: { nav: LandingContent["nav"]; brand: BrandView }) {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  // Kunci scroll halaman saat menu HP terbuka; tutup otomatis jika layar membesar ke desktop.
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    const mq = window.matchMedia("(min-width: 768px)");
    const onChange = () => mq.matches && setOpen(false);
    mq.addEventListener("change", onChange);
    return () => {
      document.body.style.overflow = "";
      mq.removeEventListener("change", onChange);
    };
  }, [open]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header className="sticky top-0 z-40 px-3 pt-[max(0.75rem,env(safe-area-inset-top))] sm:px-4">
      <div
        className={cn(
          "mx-auto max-w-6xl rounded-2xl border transition-all",
          scrolled || open ? "border-slate-200 bg-white/85 shadow-tremor-card backdrop-blur-md" : "border-transparent bg-transparent",
        )}
      >
        <div className="flex h-14 items-center justify-between px-3 sm:px-4">
          <Logo brand={brand} />
          <nav className="hidden items-center gap-1 md:flex" aria-label="Navigasi utama">
            {nav.links.map((l) => (
              <a key={l.href} href={l.href} className="rounded-lg px-3 py-2 text-sm text-slate-600 transition hover:bg-slate-100 hover:text-slate-900">
                {l.label}
              </a>
            ))}
          </nav>
          <div className="hidden items-center gap-2 md:flex">
            <Button asChild variant="ghost">
              <Link href="/login">{nav.login}</Link>
            </Button>
            <Button asChild>
              <Link href="/register">{nav.register}</Link>
            </Button>
          </div>
          <button
            type="button"
            className="flex h-11 w-11 items-center justify-center rounded-lg text-slate-700 hover:bg-slate-100 md:hidden"
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            aria-label={open ? "Tutup menu" : "Buka menu"}
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
        {open ? (
          <div className="border-t border-slate-100 px-4 pb-4 pt-2 md:hidden">
            <nav className="flex flex-col" aria-label="Navigasi seluler">
              {nav.links.map((l) => (
                <a key={l.href} href={l.href} onClick={() => setOpen(false)} className="rounded-lg px-2 py-3 text-base text-slate-700 active:bg-slate-50 hover:bg-slate-50">
                  {l.label}
                </a>
              ))}
            </nav>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <Button asChild variant="outline">
                <Link href="/login">{nav.login}</Link>
              </Button>
              <Button asChild>
                <Link href="/register">{nav.register}</Link>
              </Button>
            </div>
          </div>
        ) : null}
      </div>
    </header>
  );
}
