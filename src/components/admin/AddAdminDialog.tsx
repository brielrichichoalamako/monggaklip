"use client";

import { useState } from "react";
import { UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { useApiAction } from "@/components/ui/use-api-action";
import { postJson } from "@/lib/client/api";
import { PASSWORD_HINT } from "@/lib/validations/auth";

const EMPTY = { name: "", email: "", password: "" };

export function AddAdminDialog() {
  const { pending, run } = useApiAction();
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState(EMPTY);
  const set = (key: keyof typeof EMPTY) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setValues((v) => ({ ...v, [key]: e.target.value }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await run(() => postJson("/api/admin/admins", values));
    if (ok) {
      setOpen(false);
      setValues(EMPTY);
    }
  };

  return (
    <>
      <Button onClick={() => setOpen(true)}>
        <UserPlus className="h-4 w-4" aria-hidden /> Tambah admin
      </Button>
      <Dialog
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (!next) setValues(EMPTY);
        }}
        title="Tambah admin"
        description="Admin baru langsung aktif dan bisa membuka panel admin."
      >
        <form id="add-admin-form" className="space-y-4" onSubmit={submit} noValidate>
          <Field label="Nama" htmlFor="admin-name">
            <Input id="admin-name" value={values.name} onChange={set("name")} autoComplete="off" required />
          </Field>
          <Field label="Email" htmlFor="admin-email">
            <Input id="admin-email" type="email" value={values.email} onChange={set("email")} autoComplete="off" required />
          </Field>
          <Field
            label="Password"
            htmlFor="admin-password"
            optional
            hint={`Kosongkan jika admin akan masuk dengan Google memakai email ini. Jika diisi: ${PASSWORD_HINT}`}
          >
            <Input id="admin-password" type="password" value={values.password} onChange={set("password")} autoComplete="new-password" />
          </Field>
          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Batal
            </Button>
            <Button type="submit" pending={pending}>
              Tambah admin
            </Button>
          </div>
        </form>
      </Dialog>
    </>
  );
}
