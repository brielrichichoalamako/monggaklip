import { NotFoundView } from "@/components/ui/not-found-view";

export const metadata = { title: "Halaman tidak ditemukan" };

export default function AdminNotFound() {
  return <NotFoundView homeHref="/admin" homeLabel="Kembali ke dashboard admin" />;
}
