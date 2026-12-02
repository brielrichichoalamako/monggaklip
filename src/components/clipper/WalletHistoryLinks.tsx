import Link from "next/link";
import { Banknote, CalendarClock } from "lucide-react";
import { Button } from "@/components/ui/button";

/**
 * Pintu masuk ke riwayat uang di Dompet. Rekap tutup buku dan pencairan hanya ditampilkan di Dompet,
 * halaman lain cukup menaut ke sini supaya tidak ada tabel yang sama di dua tempat.
 */
export const WALLET_HISTORY_LINKS = {
  monthly: { href: "/dashboard/wallet?tab=monthly", label: "Riwayat tutup buku" },
  payouts: { href: "/dashboard/wallet?tab=payouts", label: "Pencairan" },
} as const;

export function WalletHistoryLinks({ className }: { className?: string }) {
  return (
    <div className={className ?? "flex flex-wrap items-center gap-2"}>
      <Button asChild size="sm" variant="outline">
        <Link href={WALLET_HISTORY_LINKS.monthly.href}>
          <CalendarClock className="h-4 w-4" aria-hidden /> {WALLET_HISTORY_LINKS.monthly.label}
        </Link>
      </Button>
      <Button asChild size="sm" variant="outline">
        <Link href={WALLET_HISTORY_LINKS.payouts.href}>
          <Banknote className="h-4 w-4" aria-hidden /> {WALLET_HISTORY_LINKS.payouts.label}
        </Link>
      </Button>
    </div>
  );
}
