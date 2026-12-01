"use client";

import { useState } from "react";
import { KeyRound } from "lucide-react";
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

export function CredentialsForm({ fields }: { fields: CredentialField[] }) {
  const { pending, run } = useApiAction();
  const [values, setValues] = useState<Record<string, string>>({});

  return (
    <form
      className="divide-y divide-slate-100"
      onSubmit={(e) => {
        e.preventDefault();
        const payload = Object.fromEntries(Object.entries(values).filter(([, value]) => value.trim() !== ""));
        void run(() => postJson("/api/admin/settings/secrets", payload)).then((ok) => {
          if (ok) setValues({});
        });
      }}
    >
      <ul>
        {fields.map((field) => (
          <li key={field.key} className="space-y-2 px-5 py-3">
            <div className="flex items-start gap-3">
              <KeyRound className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" aria-hidden />
              <div className="min-w-0 flex-1">
                <p className="text-tremor-default font-medium text-slate-900">{field.label}</p>
                <p className="text-tremor-label text-slate-500">{field.note}</p>
              </div>
              <Badge color={field.configured ? "emerald" : "slate"} dot>
                {field.configured ? "Terpasang" : "Kosong"}
              </Badge>
            </div>
            <Input
              type={field.type ?? "password"}
              name={field.key}
              autoComplete="off"
              spellCheck={false}
              value={values[field.key] ?? ""}
              placeholder={field.placeholder ?? (field.configured ? "Biarkan kosong untuk mempertahankan" : "Tempel nilai baru")}
              onChange={(e) => setValues({ ...values, [field.key]: e.target.value })}
            />
          </li>
        ))}
      </ul>
      <div className="px-5 py-4">
        <p className="mb-3 text-tremor-label text-slate-500">Nilai yang sudah tersimpan tidak ditampilkan lagi. Isi hanya kolom yang ingin diganti.</p>
        <Button type="submit" className="w-full" pending={pending} disabled={!Object.values(values).some((value) => value.trim())}>
          {pending ? "Menyimpan..." : "Simpan kredensial"}
        </Button>
      </div>
    </form>
  );
}
