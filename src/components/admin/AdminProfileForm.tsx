"use client";

import { useState } from "react";
import { Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { useApiAction } from "@/components/ui/use-api-action";
import { postJson } from "@/lib/client/api";

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-tremor-label text-slate-500">{label}</dt>
      <dd className="mt-0.5 text-tremor-default font-medium text-slate-900">{value}</dd>
    </div>
  );
}

export function AdminProfileForm({ initial }: { initial: { name: string; email: string; whatsapp: string } }) {
  const { pending, run } = useApiAction();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(initial.name);
  const [whatsapp, setWhatsapp] = useState(initial.whatsapp);

  function open() {
    setName(initial.name);
    setWhatsapp(initial.whatsapp);
    setEditing(true);
  }

  if (!editing) {
    return (
      <div>
        <dl className="grid gap-4 sm:grid-cols-2">
          <Detail label="Nama lengkap" value={initial.name || "-"} />
          <Detail label="Email" value={initial.email} />
          <Detail label="Nomor WhatsApp" value={initial.whatsapp || "Belum diisi"} />
        </dl>
        <div className="mt-4 flex justify-end">
          <Button type="button" size="sm" variant="outline" onClick={open}>
            <Pencil className="h-3.5 w-3.5" aria-hidden /> Edit
          </Button>
        </div>
      </div>
    );
  }

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        void run(() => postJson("/api/admin/profile", { name, whatsapp })).then((ok) => {
          if (ok) setEditing(false);
        });
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Nama lengkap" htmlFor="admin-profile-name">
          <Input id="admin-profile-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={100} required />
        </Field>
        <Field label="Email" htmlFor="admin-profile-email" hint="Email tidak bisa diubah.">
          <Input id="admin-profile-email" value={initial.email} disabled />
        </Field>
        <Field label="Nomor WhatsApp" htmlFor="admin-profile-wa" optional hint="Kosongkan jika tidak ingin ditampilkan.">
          <Input
            id="admin-profile-wa"
            inputMode="tel"
            value={whatsapp}
            onChange={(e) => setWhatsapp(e.target.value)}
            placeholder="08xxxxxxxxxx"
          />
        </Field>
      </div>
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button type="button" variant="outline" onClick={() => setEditing(false)} disabled={pending}>
          Batal
        </Button>
        <Button type="submit" pending={pending}>
          {pending ? "Menyimpan..." : "Simpan profil"}
        </Button>
      </div>
    </form>
  );
}
