"use client";

import { useState } from "react";
import { Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/form";
import { ImageUpload } from "@/components/ui/image-upload";
import { Input } from "@/components/ui/input";
import { UserAvatar } from "@/components/ui/user-avatar";
import { useApiAction } from "@/components/ui/use-api-action";
import { postJson } from "@/lib/client/api";

export type ProfileFormInitial = {
  name: string;
  email: string;
  whatsapp: string;
  avatarUrl: string | null;
};

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-tremor-label text-slate-500">{label}</dt>
      <dd className="mt-0.5 text-tremor-default font-medium text-slate-900">{value}</dd>
    </div>
  );
}

/**
 * Form profil SSOT untuk admin dan clipper.
 * Memakai ulang `ImageUpload` dan `UserAvatar` untuk unggah dan pratinjau foto profil.
 */
export function ProfileForm({
  endpoint,
  initial,
  whatsappRequired = false,
  whatsappHint,
  idPrefix = "profile",
}: {
  endpoint: "/api/admin/profile" | "/api/clipper/profile";
  initial: ProfileFormInitial;
  whatsappRequired?: boolean;
  whatsappHint?: string;
  idPrefix?: string;
}) {
  const { pending, run } = useApiAction();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(initial.name);
  const [whatsapp, setWhatsapp] = useState(initial.whatsapp);
  const [avatarKey, setAvatarKey] = useState<string | null>(null);
  const [avatarChanged, setAvatarChanged] = useState(false);

  function open() {
    setName(initial.name);
    setWhatsapp(initial.whatsapp);
    setAvatarKey(null);
    setAvatarChanged(false);
    setEditing(true);
  }

  if (!editing) {
    return (
      <div>
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
          <UserAvatar name={initial.name || initial.email} avatarUrl={initial.avatarUrl} size="lg" />
          <dl className="grid flex-1 gap-4 sm:grid-cols-2">
            <Detail label="Nama lengkap" value={initial.name || "-"} />
            <Detail label="Email" value={initial.email} />
            <Detail label="Nomor WhatsApp" value={initial.whatsapp || "Belum diisi"} />
          </dl>
        </div>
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
        const payload: { name: string; whatsapp: string; image?: string | null } = {
          name,
          whatsapp,
          ...(avatarChanged ? { image: avatarKey } : {}),
        };
        void run(() => postJson(endpoint, payload)).then((ok) => {
          if (ok) {
            setAvatarChanged(false);
            setEditing(false);
          }
        });
      }}
    >
      <Field label="Foto profil" optional hint="Opsional. Tampil di sidebar dan profil Anda.">
        <ImageUpload
          endpoint="/api/upload/avatar"
          initialPreviewUrl={initial.avatarUrl}
          label="Unggah foto profil"
          onChange={(key) => {
            setAvatarChanged(true);
            setAvatarKey(key);
          }}
        />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Nama lengkap" htmlFor={`${idPrefix}-name`}>
          <Input
            id={`${idPrefix}-name`}
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={100}
            required
          />
        </Field>
        <Field label="Email" htmlFor={`${idPrefix}-email`} hint="Email tidak bisa diubah.">
          <Input id={`${idPrefix}-email`} value={initial.email} disabled />
        </Field>
        <Field
          label="Nomor WhatsApp"
          htmlFor={`${idPrefix}-wa`}
          optional={!whatsappRequired}
          hint={whatsappHint}
        >
          <Input
            id={`${idPrefix}-wa`}
            inputMode="tel"
            required={whatsappRequired}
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
