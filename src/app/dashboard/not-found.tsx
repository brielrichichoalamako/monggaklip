import { NotFoundView } from "@/components/ui/not-found-view";

export const metadata = { title: "Halaman tidak ditemukan" };

export default function DashboardNotFound() {
  return <NotFoundView homeHref="/dashboard" homeLabel="Kembali ke dashboard" />;
}
