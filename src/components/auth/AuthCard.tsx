import Link from "next/link";
import type { ReactNode } from "react";
import { LogoMark } from "@/components/ui/brand";
import { toBrandView } from "@/lib/siteContent/resolve";
import { getLandingContent } from "@/services/siteContent";

/**
 * Kerangka semua halaman auth (login, daftar, lupa/reset password, verifikasi email, lengkapi profil).
 * Logo dan nama merek diambil dari konten situs, jadi berubah otomatis saat admin menggantinya.
 * Gaya dan komponen isi ada di authKit.tsx dan AuthControls.tsx.
 */

type Props = {
  /** Boleh memakai {brand} untuk nama merek dari konten situs. */
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
};

export async function AuthCard({ title, description, children, footer }: Props) {
  const brand = toBrandView((await getLandingContent()).brand);

  return (
    <main className="relative flex min-h-dvh flex-col overflow-hidden bg-[#070b17] text-slate-100">
      {/* Cahaya latar halus, murni dekoratif. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-[420px] bg-[radial-gradient(600px_260px_at_50%_0%,rgb(59_130_246/0.16),transparent_70%)]"
      />

      <header className="relative z-10 px-4 pb-3 pt-[max(1rem,env(safe-area-inset-top))] sm:px-8 sm:py-5">
        <Link
          href="/"
          aria-label={brand.name}
          className="inline-flex items-center gap-2.5 rounded-lg text-xl font-semibold tracking-tight text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300"
        >
          <LogoMark logoUrl={brand.logoUrl} />
          {!brand.logoUrl || brand.showName ? <span>{brand.name}</span> : null}
        </Link>
      </header>

      <div className="relative z-10 flex flex-1 flex-col items-center px-4 pb-[max(2rem,env(safe-area-inset-bottom))] pt-2 sm:pb-12 sm:pt-10">
        <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-slate-700/70 bg-slate-900/80 p-2.5 shadow-[0_0_40px_-8px_rgb(59_130_246/0.45)] sm:mb-6 sm:h-20 sm:w-20 sm:p-3">
          <LogoMark logoUrl={brand.logoUrl} className={brand.logoUrl ? "h-full w-full max-w-full" : "h-9 w-9 rounded-xl sm:h-12 sm:w-12"} />
        </div>

        <h1 className="text-center text-2xl font-semibold tracking-tight text-white sm:text-[1.75rem]">
          {title.replace("{brand}", brand.name)}
        </h1>
        {description ? <p className="mt-2 max-w-sm text-center text-sm text-slate-400">{description}</p> : null}

        <div className="mt-6 w-full max-w-[26rem] rounded-2xl border border-slate-700/70 bg-slate-900/70 p-5 shadow-2xl shadow-black/30 backdrop-blur sm:mt-8 sm:p-7">
          {children}
        </div>

        {footer ? <div className="mt-6 text-center text-sm text-slate-400">{footer}</div> : null}
      </div>
    </main>
  );
}
