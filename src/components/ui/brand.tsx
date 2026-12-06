import Link from "next/link";
import { Facebook } from "lucide-react";
import { cn } from "@/lib/utils";
import { APP_NAME, type Platform } from "@/lib/constants";
import type { BrandView } from "@/lib/siteContent/schema";

/**
 * Ikon merek. Jika admin mengunggah logo (`logoUrl`), gambar itu yang tampil;
 * jika tidak, ikon bawaan. Ukuran diatur lewat className (tinggi), lebar mengikuti gambar.
 */
export function LogoMark({ className, logoUrl }: { className?: string; logoUrl?: string | null }) {
  if (logoUrl) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={logoUrl} alt="" aria-hidden className={cn("h-8 w-auto max-w-[10rem] shrink-0 object-contain", className)} />
    );
  }
  return (
    <span
      className={cn(
        "flex h-8 w-8 items-center justify-center rounded-tremor-default bg-gradient-to-br from-blue-500 to-blue-700 text-white shadow-sm",
        className,
      )}
      aria-hidden
    >
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none">
        <rect x="3" y="5" width="13" height="14" rx="2.5" stroke="currentColor" strokeWidth="2" />
        <path d="M16 10.5l5-3v9l-5-3" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
        <path d="M8 9.5v5l4-2.5-4-2.5z" fill="currentColor" />
      </svg>
    </span>
  );
}

/** Logo + nama merek. `brand` berasal dari konten situs (admin); tanpa itu dipakai nilai bawaan. */
export function Logo({
  href = "/",
  className,
  brand,
  tone = "light",
}: {
  href?: string;
  className?: string;
  brand?: BrandView;
  tone?: "light" | "dark";
}) {
  const name = brand?.name ?? APP_NAME;
  const showName = !brand?.logoUrl || brand.showName;
  return (
    <Link
      href={href}
      aria-label={name}
      className={cn(
        "flex items-center gap-2.5 font-semibold tracking-tight",
        tone === "dark" ? "text-white" : "text-slate-900",
        className,
      )}
    >
      <LogoMark logoUrl={brand?.logoUrl} />
      {showName ? <span>{name}</span> : null}
    </Link>
  );
}

/** Ikon platform kecil. TikTok digambar manual karena tidak ada di lucide. */
export function PlatformIcon({ platform, className }: { platform: Platform | string; className?: string }) {
  const cls = cn("h-4 w-4 shrink-0", className);
  if (platform === "TIKTOK") {
    return (
      <svg viewBox="0 0 24 24" className={cls} fill="currentColor" aria-hidden>
        <path d="M16.6 5.82A4.28 4.28 0 0 1 15.54 3h-3.09v12.4a2.59 2.59 0 1 1-2.59-2.6c.27 0 .53.04.77.11V9.75a5.7 5.7 0 0 0-.77-.05 5.69 5.69 0 1 0 5.68 5.69V9.01a7.35 7.35 0 0 0 4.3 1.38V7.3a4.3 4.3 0 0 1-3.24-1.48z" />
      </svg>
    );
  }
  if (platform === "INSTAGRAM") {
    return (
      <svg viewBox="0 0 24 24" className={cls} fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
        <rect x="3" y="3" width="18" height="18" rx="5" />
        <circle cx="12" cy="12" r="4" />
        <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
      </svg>
    );
  }
  if (platform === "FACEBOOK") return <Facebook className={cls} aria-hidden />;
  return (
    <svg viewBox="0 0 24 24" className={cls} fill="currentColor" aria-hidden>
      <path d="M21.6 7.2a2.5 2.5 0 0 0-1.77-1.77C18.27 5 12 5 12 5s-6.27 0-7.83.43A2.5 2.5 0 0 0 2.4 7.2 26 26 0 0 0 2 12a26 26 0 0 0 .4 4.8 2.5 2.5 0 0 0 1.77 1.77C5.73 19 12 19 12 19s6.27 0 7.83-.43a2.5 2.5 0 0 0 1.77-1.77A26 26 0 0 0 22 12a26 26 0 0 0-.4-4.8zM10 15V9l5.2 3L10 15z" />
    </svg>
  );
}
