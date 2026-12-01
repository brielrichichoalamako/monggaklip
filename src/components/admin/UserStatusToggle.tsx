"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { useApiAction } from "@/components/ui/use-api-action";
import { postJson } from "@/lib/client/api";

export function UserStatusToggle({ userId, name, isActive }: { userId: string; name: string; isActive: boolean }) {
  const { pending, run } = useApiAction();
  const [open, setOpen] = useState(false);
  const apply = async () => {
    if (await run(() => postJson(`/api/admin/users/${userId}/status`, { isActive: !isActive }))) setOpen(false);
  };

  if (!isActive) {
    return (
      <Button size="sm" variant="outline" pending={pending} onClick={apply}>
        Aktifkan
      </Button>
    );
  }
  return (
    <>
      <Button size="sm" variant="ghost" className="text-red-600 hover:bg-red-50" onClick={() => setOpen(true)}>
        Nonaktifkan
      </Button>
      <Dialog
        open={open}
        onOpenChange={setOpen}
        title={`Nonaktifkan ${name}?`}
        description="Clipper langsung keluar dari sesi dan tidak bisa login. Saldo dan riwayat tetap tersimpan."
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setOpen(false)}>
              Batal
            </Button>
            <Button variant="destructive" pending={pending} onClick={apply}>
              Nonaktifkan
            </Button>
          </>
        }
      />
    </>
  );
}
