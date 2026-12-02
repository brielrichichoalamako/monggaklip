import Link from "next/link";
import { ShieldX } from "lucide-react";
import { LogoMark } from "@/components/ui/brand";
import { Button } from "@/components/ui/button";
import { getCurrentUser } from "@/lib/auth/session";

export const metadata = { title: "Akses ditolak" };
export const dynamic = "force-dynamic";

export default async function AccessDeniedPage() {
  const user = await getCurrentUser();
  const isAdmin = user?.role === "ADMIN";
  const homeHref = !user ? "/login" : isAdmin ? "/admin" : "/dashboard";
  const homeLabel = !user ? "Masuk" : isAdmin ? "Ke panel admin" : "Ke dashboard";

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-slate-50 px-6 text-center">
      <LogoMark className="h-10 w-10" />
      <span className="mt-8 flex h-12 w-12 items-center justify-center rounded-full bg-amber-50 text-amber-700">
        <ShieldX className="h-6 w-6" aria-hidden />
      </span>
      <h1 className="mt-5 text-2xl font-semibold tracking-tight text-slate-900">Panel admin terkunci</h1>
      <p className="mt-2 max-w-sm text-sm text-slate-500">
        {isAdmin
          ? "Akun ini adalah admin. Lanjutkan dari panel admin."
          : "Akun clipper tidak bisa membuka halaman admin. Kampanye, setoran, dan dompet ada di dashboard."}
      </p>
      <Button asChild className="mt-6">
        <Link href={homeHref}>{homeLabel}</Link>
      </Button>
    </main>
  );
}
