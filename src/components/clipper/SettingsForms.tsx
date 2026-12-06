"use client";

import { useState } from "react";
import { ExternalLink, Pencil, Plus, Trash2 } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field, Select } from "@/components/ui/form";
import { StatusBadge } from "@/components/ui/badge";
import { CopyButton } from "@/components/ui/copy-button";
import { Dialog } from "@/components/ui/dialog";
import { PlatformIcon } from "@/components/ui/brand";
import { useApiAction } from "@/components/ui/use-api-action";
import { postJson, sendJson } from "@/lib/client/api";
import { BANK_GROUPS, BANK_NAMES, BANK_OTHER_VALUE, PLATFORM_LABELS, PLATFORMS, type Platform } from "@/lib/constants";

/** Nama tujuan yang tidak ada di daftar dianggap "Lainnya" supaya tetap bisa diedit. */
function bankChoiceOf(name: string | undefined | null): { choice: string; custom: string } {
  if (!name) return { choice: "", custom: "" };
  return BANK_NAMES.includes(name) ? { choice: name, custom: "" } : { choice: BANK_OTHER_VALUE, custom: name };
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-tremor-label text-slate-500">{label}</dt>
      <dd className="mt-0.5 text-tremor-default font-medium text-slate-900">{value}</dd>
    </div>
  );
}

export function ProfileForm({ initial }: { initial: { name: string; email: string; whatsapp: string } }) {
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
        void run(() => postJson("/api/clipper/profile", { name, whatsapp })).then((ok) => {
          if (ok) setEditing(false);
        });
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Nama lengkap" htmlFor="name">
          <Input id="name" value={name} onChange={(e) => setName(e.target.value)} maxLength={100} />
        </Field>
        <Field label="Email" htmlFor="email" hint="Email tidak bisa diubah.">
          <Input id="email" value={initial.email} disabled />
        </Field>
        <Field label="Nomor WhatsApp" htmlFor="wa" hint="Wajib. Dipakai admin jika ada kendala pembayaran.">
          <Input id="wa" inputMode="tel" required value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} placeholder="08xxxxxxxxxx" />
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

/** Mode onboarding: form langsung terbuka, simpan/lewati memanggil callback (bukan menutup form). */
type OnboardingHooks = { onSaved: () => void; onSkip: () => void };

export function BankAccountForm({
  initial,
  onboarding,
}: {
  initial: { bankName: string; accountNumber: string; accountHolderName: string } | null;
  onboarding?: OnboardingHooks;
}) {
  const { pending, run } = useApiAction();
  const [editing, setEditing] = useState(Boolean(onboarding));
  const [bankChoice, setBankChoice] = useState(bankChoiceOf(initial?.bankName).choice);
  const [bankCustom, setBankCustom] = useState(bankChoiceOf(initial?.bankName).custom);
  const bankName = bankChoice === BANK_OTHER_VALUE ? bankCustom.trim() : bankChoice;
  const [accountNumber, setAccountNumber] = useState(initial?.accountNumber ?? "");
  const [holder, setHolder] = useState(initial?.accountHolderName ?? "");

  function open() {
    const c = bankChoiceOf(initial?.bankName);
    setBankChoice(c.choice);
    setBankCustom(c.custom);
    setAccountNumber(initial?.accountNumber ?? "");
    setHolder(initial?.accountHolderName ?? "");
    setEditing(true);
  }

  if (!editing) {
    return (
      <div>
        {initial ? (
          <dl className="grid gap-4 sm:grid-cols-3">
            <Detail label="Bank / e-wallet" value={initial.bankName} />
            <Detail label="Nomor rekening / HP" value={initial.accountNumber} />
            <Detail label="Nama pemilik" value={initial.accountHolderName} />
          </dl>
        ) : (
          <p className="text-tremor-default text-slate-500">Belum ada rekening. Tambahkan dulu agar saldo bisa ditarik.</p>
        )}
        <div className="mt-4 flex justify-end">
          <Button type="button" size="sm" variant={initial ? "outline" : "default"} onClick={open}>
            {initial ? <Pencil className="h-3.5 w-3.5" aria-hidden /> : <Plus className="h-3.5 w-3.5" aria-hidden />}
            {initial ? "Edit" : "Tambah rekening"}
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
        void run(() => postJson("/api/clipper/bank-account", { bankName, accountNumber, accountHolderName: holder })).then((ok) => {
          if (!ok) return;
          if (onboarding) onboarding.onSaved();
          else setEditing(false);
        });
      }}
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Bank / e-wallet" htmlFor="bank">
          <Select id="bank" value={bankChoice} onChange={(e) => setBankChoice(e.target.value)}>
            <option value="" disabled>
              Pilih...
            </option>
            {Object.entries(BANK_GROUPS).map(([group, names]) => (
              <optgroup key={group} label={group}>
                {names.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </optgroup>
            ))}
            <option value={BANK_OTHER_VALUE}>Lainnya (tulis sendiri)</option>
          </Select>
        </Field>
        {bankChoice === BANK_OTHER_VALUE ? (
          <div className="sm:col-span-2">
            <Field label="Nama bank / e-wallet" htmlFor="bank-custom" hint="Tulis nama lengkap tujuan pencairan Anda.">
              <Input id="bank-custom" value={bankCustom} onChange={(e) => setBankCustom(e.target.value)} maxLength={60} placeholder="Contoh: Bank Nagari" autoFocus />
            </Field>
          </div>
        ) : null}
        <Field label="Nomor rekening / HP" htmlFor="acc">
          <Input id="acc" inputMode="numeric" className="tabular" value={accountNumber} onChange={(e) => setAccountNumber(e.target.value.replace(/[^\d]/g, ""))} maxLength={20} />
        </Field>
        <div className="sm:col-span-2">
          <Field label="Nama pemilik" htmlFor="holder" hint="Harus sama dengan nama di rekening.">
            <Input id="holder" value={holder} onChange={(e) => setHolder(e.target.value)} maxLength={100} />
          </Field>
        </div>
      </div>
      <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        {onboarding ? (
          <Button type="button" variant="outline" onClick={onboarding.onSkip} disabled={pending}>
            Lewati, isi nanti
          </Button>
        ) : (
          <Button type="button" variant="outline" onClick={() => setEditing(false)} disabled={pending}>
            Batal
          </Button>
        )}
        <Button type="submit" pending={pending} disabled={bankName.length < 2}>
          {pending ? "Menyimpan..." : onboarding ? "Simpan dan selesai" : initial ? "Perbarui rekening" : "Simpan rekening"}
        </Button>
      </div>
    </form>
  );
}

type Account = { id: string; platform: string; username: string; profileUrl: string; verificationCode: string; status: string; submissionCount: number };

const PROFILE_PLACEHOLDER: Record<Platform, string> = {
  TIKTOK: "https://www.tiktok.com/@username",
  INSTAGRAM: "https://www.instagram.com/username",
  YOUTUBE: "https://www.youtube.com/@channel",
  FACEBOOK: "https://www.facebook.com/username",
};

export function SocialAccountsManager({ accounts }: { accounts: Account[] }) {
  const { pending, run } = useApiAction();
  const [platform, setPlatform] = useState<Platform>("TIKTOK");
  const [username, setUsername] = useState("");
  const [profileUrl, setProfileUrl] = useState("");
  const [newCode, setNewCode] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);

  return (
    <div className="space-y-6">
      {accounts.length > 0 ? (
        <ul className="divide-y divide-slate-100 rounded-tremor-default border border-slate-200">
          {accounts.map((a) => (
            <li key={a.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-3 py-3 sm:px-4">
              <span className="flex h-9 w-9 items-center justify-center rounded-tremor-small bg-slate-100 text-slate-700">
                <PlatformIcon platform={a.platform} />
              </span>
              <div className="min-w-0 flex-1">
                <a href={a.profileUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-medium text-slate-900 hover:text-blue-600">
                  @{a.username} <ExternalLink className="h-3 w-3" aria-hidden />
                </a>
                <p className="text-tremor-label text-slate-500">{PLATFORM_LABELS[a.platform as Platform] ?? a.platform}</p>
              </div>
              {a.status !== "VERIFIED" ? (
                <span className="inline-flex items-center gap-1 rounded-tremor-small bg-slate-100 px-2 py-1 font-mono text-xs font-semibold text-slate-800">
                  {a.verificationCode}
                  <CopyButton value={a.verificationCode} className="p-0.5" />
                </span>
              ) : null}
              <StatusBadge kind="social" value={a.status} />
              {a.submissionCount === 0 ? (
                <button
                  type="button"
                  disabled={pending}
                  onClick={async () => {
                    setDeletingId(a.id);
                    await run(() => sendJson(`/api/clipper/social-accounts/${a.id}`, undefined, "DELETE"));
                    setDeletingId(null);
                  }}
                  className="rounded-tremor-small p-2.5 text-slate-400 hover:bg-red-50 sm:p-1.5 hover:text-red-600 disabled:opacity-50"
                  aria-label={`Hapus @${a.username}`}
                  aria-busy={deletingId === a.id || undefined}
                >
                  {deletingId === a.id ? <Skeleton className="h-4 w-4" /> : <Trash2 className="h-4 w-4" />}
                </button>
              ) : null}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-tremor-default text-slate-500">Belum ada akun sosial media.</p>
      )}

      {adding ? (
      <form
        className="rounded-tremor-default border border-slate-200 bg-slate-50/60 p-4 sm:p-5"
        onSubmit={async (e) => {
          e.preventDefault();
          const ok = await run(() => postJson<{ verificationCode: string }>("/api/clipper/social-accounts", { platform, username, profileUrl }), {
            onSuccess: (res) => {
              setNewCode(res.verificationCode);
              setUsername("");
              setProfileUrl("");
            },
          });
          if (ok) setAdding(false);
        }}
      >
        <p className="mb-3 text-tremor-default font-medium text-slate-900">Tambah akun</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Platform" htmlFor="sp">
            <Select id="sp" value={platform} onChange={(e) => setPlatform(e.target.value as Platform)}>
              {PLATFORMS.map((p) => (
                <option key={p} value={p}>
                  {PLATFORM_LABELS[p]}
                </option>
              ))}
            </Select>
          </Field>
          <Field
            label={platform === "FACEBOOK" ? "Username atau ID Facebook" : "Username"}
            htmlFor="su"
            hint={platform === "FACEBOOK" ? "Gunakan nama pengguna atau ID yang tercantum pada URL profil atau Halaman." : undefined}
          >
            <Input id="su" value={username} onChange={(e) => setUsername(e.target.value)} placeholder="@username" />
          </Field>
          <div className="sm:col-span-2">
            <Field label="URL profil" htmlFor="sl">
              <Input id="sl" type="url" value={profileUrl} onChange={(e) => setProfileUrl(e.target.value)} placeholder={PROFILE_PLACEHOLDER[platform]} />
            </Field>
          </div>
          <div className="flex flex-col-reverse gap-2 sm:col-span-2 sm:flex-row sm:justify-end">
            <Button type="button" variant="outline" onClick={() => setAdding(false)} disabled={pending}>
              Batal
            </Button>
            <Button type="submit" pending={pending} disabled={!username || !profileUrl}>
              <Plus className="h-4 w-4" aria-hidden /> Tambah
            </Button>
          </div>
        </div>
      </form>
      ) : (
        <div className="flex justify-end">
          <Button type="button" size="sm" onClick={() => setAdding(true)}>
            <Plus className="h-3.5 w-3.5" aria-hidden /> Tambah akun
          </Button>
        </div>
      )}

      <Dialog
        open={Boolean(newCode)}
        onOpenChange={(o) => !o && setNewCode(null)}
        title="Tempel kode ini di bio akun Anda"
        description="Admin akan membuka profil Anda dan mencocokkan kode di bio. Setelah terverifikasi, kode boleh dihapus."
        size="sm"
        footer={<Button onClick={() => setNewCode(null)}>Sudah saya tempel</Button>}
      >
        <div className="flex items-center justify-center gap-2 rounded-tremor-default border border-dashed border-blue-300 bg-blue-50 py-5">
          <span className="font-mono text-2xl font-bold tracking-wider text-blue-800">{newCode}</span>
          {newCode ? <CopyButton value={newCode} /> : null}
        </div>
      </Dialog>
    </div>
  );
}
