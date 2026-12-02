import Link from "next/link";
import { SearchX } from "lucide-react";
import { Button } from "@/components/ui/button";

type NotFoundViewProps = {
  homeHref: string;
  homeLabel: string;
  /** Tampil di dalam layout (admin/dashboard) atau layar penuh (root). */
  fullScreen?: boolean;
  description?: string;
};

export function NotFoundView({
  homeHref,
  homeLabel,
  fullScreen = false,
  description = "Tautan mungkin salah, halaman sudah dipindahkan, atau data yang dicari sudah dihapus.",
}: NotFoundViewProps) {
  return (
    <main
      className={`flex flex-col items-center justify-center px-6 text-center ${
        fullScreen ? "min-h-dvh bg-slate-50" : "min-h-[60vh]"
      }`}
    >
      <span className="flex h-12 w-12 items-center justify-center rounded-full bg-blue-50 text-blue-600">
        <SearchX className="h-6 w-6" aria-hidden />
      </span>
      <p className="mt-5 text-sm font-semibold text-blue-600">404</p>
      <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">Halaman tidak ditemukan</h1>
      <p className="mt-2 max-w-sm text-sm text-slate-500">{description}</p>
      <Button asChild className="mt-6">
        <Link href={homeHref}>{homeLabel}</Link>
      </Button>
    </main>
  );
}
