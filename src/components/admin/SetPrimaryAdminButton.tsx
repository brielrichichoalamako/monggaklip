"use client";

import { useState } from "react";
import { Crown } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { useApiAction } from "@/components/ui/use-api-action";
import { postJson } from "@/lib/client/api";

export function SetPrimaryAdminButton({ userId, name }: { userId: string; name: string }) {
  const { pending, run } = useApiAction();
  const [open, setOpen] = useState(false);
  const apply = async () => {
    if (await run(() => postJson(`/api/admin/admins/${userId}/primary`, {}))) setOpen(false);
  };

  return (
    <>
      <Button size="sm" variant="outline" onClick={() => setOpen(true)}>
        <Crown className="h-3.5 w-3.5" aria-hidden /> Jadikan admin utama
      </Button>
      <Dialog
        open={open}
        onOpenChange={setOpen}
        title={`Jadikan ${name} admin utama?`}
        description="Admin utama saat ini menjadi admin biasa. Hanya admin utama yang bisa menambah admin dan memilih admin utama."
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Batal
            </Button>
            <Button pending={pending} onClick={apply}>
              Ya, jadikan admin utama
            </Button>
          </>
        }
      />
    </>
  );
}
