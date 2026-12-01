import Link from "next/link";
import { Button } from "@/components/ui/button";
import { LogoMark } from "@/components/ui/brand";

export const metadata = { title: "Halaman tidak ditemukan" };

export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-slate-50 px-6 text-center">
      <LogoMark className="h-10 w-10" />
      <p className="mt-6 text-sm font-semibold text-blue-600">404</p>
      <h1 className="mt-2 text-2xl font-semibold tracking-tight text-slate-900">Halaman tidak ditemukan</h1>
      <p className="mt-2 max-w-sm text-sm text-slate-500">Tautan mungkin salah atau halaman sudah dipindahkan.</p>
      <Button asChild className="mt-6">
        <Link href="/">Kembali ke beranda</Link>
      </Button>
    </main>
  );
}
