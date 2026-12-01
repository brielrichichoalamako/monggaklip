"use client";

import { useState } from "react";
import { RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useAppTransition } from "@/components/ui/app-transition";
import { postJson } from "@/lib/client/api";
import { formatIDR } from "@/lib/finance";

type Summary = {
  attempted: number;
  scraped: number;
  failed: number;
  queued: number;
  queuedEarnings: number;
  cutoffMarked: number;
  skipped: Record<string, number>;
  quotaUsedToday: number;
  quotaLimit: number;
};

const SKIP_LABELS: Record<string, string> = {
  MANUAL_MODE: "mode manual",
  PLATFORM_DISABLED: "platform nonaktif",
  QUOTA_EXHAUSTED: "kuota habis",
  INTERVAL_NOT_ELAPSED: "belum waktunya",
  NOT_CONFIGURED: "scraper belum dikonfigurasi",
  NO_RATE: "tarif nonaktif",
  PENDING_APPROVAL: "menunggu persetujuan",
};

export function SyncViewsButton() {
  const nav = useAppTransition();
  const [pending, setPending] = useState(false);

  return (
    <Button
      pending={pending}
      onClick={async () => {
        setPending(true);
        const res = await postJson<{ summary: Summary }>("/api/admin/sync-views", {});
        setPending(false);
        if (!res.ok) {
          toast.error(res.message);
          return;
        }
        const s = res.summary;
        const skipped = Object.entries(s.skipped)
          .map(([k, n]) => `${n} ${SKIP_LABELS[k] ?? k}`)
          .join(", ");
        const queue = s.queued > 0 ? ` · ${s.queued} menunggu persetujuan (${formatIDR(s.queuedEarnings)})` : "";
        toast.success(`Sync selesai: ${s.scraped} berhasil, ${s.failed} gagal, ${s.cutoffMarked} mencapai batas waktu`, {
          description: `Kuota ${s.quotaUsedToday}/${s.quotaLimit}${queue}${skipped ? ` · Dilewati: ${skipped}` : ""}`,
        });
        nav.refresh();
      }}
    >
      <RefreshCw className="h-4 w-4" aria-hidden />
      {pending ? "Menyinkronkan..." : "Sync views sekarang"}
    </Button>
  );
}
