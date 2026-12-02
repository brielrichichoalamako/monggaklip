import { LogoMark } from "@/components/ui/brand";
import { NotFoundView } from "@/components/ui/not-found-view";

export const metadata = { title: "Halaman tidak ditemukan" };

export default function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-slate-50">
      <LogoMark className="h-10 w-10" />
      <NotFoundView homeHref="/" homeLabel="Kembali ke beranda" />
    </div>
  );
}
