import Link from "next/link";
import { APP_NAME } from "@/lib/constants";
import { getCurrentUser } from "@/lib/auth/session";
import { Button } from "@/components/ui/button";

export default async function HomePage() {
  const user = await getCurrentUser();
  const primaryHref = user ? (user.role === "ADMIN" ? "/admin" : "/dashboard") : "/register";

  return (
    <main className="min-h-screen bg-white">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
        <span className="text-lg font-semibold tracking-tight">{APP_NAME}</span>
        <nav className="flex items-center gap-2">
          {user ? (
            <Button asChild variant="outline">
              <Link href={primaryHref}>Buka dashboard</Link>
            </Button>
          ) : (
            <>
              <Button asChild variant="ghost">
                <Link href="/login">Masuk</Link>
              </Button>
              <Button asChild>
                <Link href="/register">Daftar gratis</Link>
              </Button>
            </>
          )}
        </nav>
      </header>

      <section className="mx-auto max-w-3xl px-6 pb-24 pt-16 text-center">
        <p className="text-sm font-medium text-blue-600">Clipping video, dibayar per 1.000 views</p>
        <h1 className="mt-4 text-4xl font-semibold tracking-tight text-slate-900 sm:text-5xl">
          Ubah video kreator jadi penghasilan dari setiap views.
        </h1>
        <p className="mx-auto mt-6 max-w-xl text-base leading-7 text-slate-600">
          Pilih kampanye, buat klip dari video sumber, dan dapatkan bayaran berdasarkan views terverifikasi di TikTok, Instagram Reels, dan YouTube Shorts.
        </p>
        <div className="mt-10 flex justify-center gap-3">
          <Button asChild size="lg">
            <Link href={primaryHref}>{user ? "Lanjutkan" : "Mulai sekarang"}</Link>
          </Button>
        </div>
      </section>
    </main>
  );
}
