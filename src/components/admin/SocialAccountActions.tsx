"use client";

import { Check, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useApiAction } from "@/components/ui/use-api-action";
import { postJson } from "@/lib/client/api";

export function SocialAccountActions({ accountId, status }: { accountId: string; status: string }) {
  const { pending, run } = useApiAction();
  const decide = (decision: "VERIFIED" | "REJECTED") =>
    run(() => postJson(`/api/admin/social-accounts/${accountId}/verify`, { decision }));

  return (
    <div className="flex gap-2 max-md:[&>button]:flex-1 md:justify-end md:gap-1.5">
      {status !== "VERIFIED" ? (
        <Button size="sm" pending={pending} onClick={() => decide("VERIFIED")}>
          <Check className="h-3.5 w-3.5" aria-hidden /> Verifikasi
        </Button>
      ) : null}
      {status !== "REJECTED" ? (
        <Button size="sm" variant="outline" pending={pending} onClick={() => decide("REJECTED")}>
          <X className="h-3.5 w-3.5" aria-hidden /> {status === "VERIFIED" ? "Cabut" : "Tolak"}
        </Button>
      ) : null}
    </div>
  );
}
