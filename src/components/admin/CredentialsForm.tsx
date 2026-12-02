"use client";

import { useState } from "react";
import { KeyRound, Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useApiAction } from "@/components/ui/use-api-action";
import { postJson } from "@/lib/client/api";

export type CredentialField = {
  key: "APIFY_TOKEN" | "BREVO_API_KEY" | "BREVO_SENDER_EMAIL" | "BREVO_SENDER_NAME" | "CRON_SECRET";
  label: string;
  note: string;
  configured: boolean;
  type?: "password" | "email" | "text";
  placeholder?: string;
};

export type CredentialGroup = {
  title: string;
  description: string;
  fields: CredentialField[];
};

export function CredentialsForm({ groups }: { groups: CredentialGroup[] }) {
  const { pending, run } = useApiAction();
  const [editing, setEditing] = useState<CredentialField["key"] | null>(null);
  const [draft, setDraft] = useState("");

  function open(key: CredentialField["key"]) {
    setEditing(key);
    setDraft("");
  }

  function close() {
    setEditing(null);
    setDraft("");
  }

  return (
    <div className="divide-y divide-slate-100">
      {groups.map((group) => (
        <section key={group.title} className="px-4 py-4 sm:px-5">
          <h3 className="text-tremor-default font-semibold text-slate-900">{group.title}</h3>
          <p className="mt-0.5 text-tremor-label text-slate-500">{group.description}</p>
          <ul className="mt-3 divide-y divide-slate-100 rounded-tremor-default border border-slate-200">
            {group.fields.map((field) => {
              const openEditor = editing === field.key;
              return (
                <li key={field.key} className="px-4 py-3">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
                    <div className="flex min-w-0 flex-1 gap-3">
                      <KeyRound className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" aria-hidden />
                      <div className="min-w-0">
                        <p className="text-tremor-default font-medium text-slate-900">{field.label}</p>
                        <p className="text-tremor-label text-slate-500">{field.note}</p>
                      </div>
                    </div>
                    <div className="flex items-center justify-end gap-2 pl-7 sm:shrink-0 sm:pl-0">
                      <Badge color={field.configured ? "emerald" : "slate"} dot>
                        {field.configured ? "Terpasang" : "Kosong"}
                      </Badge>
                      {openEditor ? null : (
                        <Button type="button" size="sm" variant="outline" onClick={() => open(field.key)} disabled={pending}>
                          <Pencil className="h-3.5 w-3.5" aria-hidden />
                          {field.configured ? "Perbarui" : "Isi"}
                        </Button>
                      )}
                    </div>
                  </div>
                  {openEditor ? (
                    <form
                      className="mt-3 space-y-3 sm:pl-7"
                      onSubmit={(e) => {
                        e.preventDefault();
                        const value = draft.trim();
                        if (!value) return;
                        void run(() => postJson("/api/admin/settings/secrets", { [field.key]: value })).then((ok) => {
                          if (ok) close();
                        });
                      }}
                    >
                      <Input
                        type={field.type ?? "password"}
                        name={field.key}
                        autoFocus
                        autoComplete={field.type === "email" ? "off" : "new-password"}
                        spellCheck={false}
                        value={draft}
                        placeholder={field.placeholder ?? "Tempel nilai baru"}
                        onChange={(e) => setDraft(e.target.value)}
                      />
                      <p className="text-tremor-label text-slate-500">Nilai yang sudah tersimpan tidak ditampilkan. Menyimpan mengganti nilai lama.</p>
                      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                        <Button type="button" size="sm" variant="outline" onClick={close} disabled={pending}>
                          Batal
                        </Button>
                        <Button type="submit" size="sm" pending={pending} disabled={!draft.trim()}>
                          {pending ? "Menyimpan..." : "Simpan"}
                        </Button>
                      </div>
                    </form>
                  ) : null}
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
