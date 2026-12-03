"use client";

import { useState } from "react";
import { CheckCircle2, Pause, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { useApiAction } from "@/components/ui/use-api-action";
import { postJson } from "@/lib/client/api";
import type { CampaignStatus } from "@/lib/constants";

export function CampaignStatusActions({ campaignId, status }: { campaignId: string; status: CampaignStatus }) {
  const { pending, run } = useApiAction();
  const [confirmDone, setConfirmDone] = useState(false);
  const change = (next: CampaignStatus) => run(() => postJson(`/api/admin/campaigns/${campaignId}/status`, { status: next }));

  if (status === "COMPLETED") return null;

  if (status === "DRAFT") {
    return (
      <Button size="sm" pending={pending} onClick={() => change("ACTIVE")}>
        <Play className="h-3.5 w-3.5" aria-hidden /> Publikasikan
      </Button>
    );
  }

  return (
    <>
      {status === "ACTIVE" ? (
        <Button variant="outline" size="sm" pending={pending} onClick={() => change("PAUSED_MANUAL")}>
          <Pause className="h-3.5 w-3.5" aria-hidden /> Jeda
        </Button>
      ) : (
        <Button size="sm" pending={pending} onClick={() => change("ACTIVE")}>
          <Play className="h-3.5 w-3.5" aria-hidden /> Aktifkan
        </Button>
      )}
      <Button variant="outline" size="sm" pending={pending} onClick={() => setConfirmDone(true)}>
        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden /> Selesaikan
      </Button>

      <Dialog
        open={confirmDone}
        onOpenChange={setConfirmDone}
        title="Selesaikan kampanye?"
        description="Kampanye berhenti menerima setoran dan views tidak lagi dihitung. Tindakan ini tidak bisa dibatalkan."
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setConfirmDone(false)}>
              Batal
            </Button>
            <Button
              variant="destructive"
              pending={pending}
              onClick={async () => {
                if (await change("COMPLETED")) setConfirmDone(false);
              }}
            >
              Ya, selesaikan
            </Button>
          </>
        }
      />
    </>
  );
}
