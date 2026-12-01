"use client";

import { useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { signOut } from "next-auth/react";
import { Check, Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardBody } from "@/components/ui/card";
import { Field } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { useApiAction } from "@/components/ui/use-api-action";
import { postJson } from "@/lib/client/api";
import { whatsappSchema } from "@/lib/validations/auth";
import { cn } from "@/lib/utils";
import { BankAccountForm, SocialAccountsManager } from "@/components/clipper/SettingsForms";

export type OnboardingAccount = {
  id: string;
  platform: string;
  username: string;
  profileUrl: string;
  verificationCode: string;
  status: string;
  submissionCount: number;
};

export type OnboardingBank = { bankName: string; accountNumber: string; accountHolderName: string };

const STEPS = ["Nomor WhatsApp", "Akun sosial media", "Rekening"] as const;
/** Indeks langkah ringkasan (setelah langkah terakhir). */
const SUMMARY = STEPS.length;

type Props = {
  name: string;
  whatsapp: string;
  accounts: OnboardingAccount[];
  bank: OnboardingBank | null;
  /** Langkah pertama yang belum selesai, dihitung di server. */
  initialStep: number;
};

/** Onboarding clipper: WhatsApp wajib; akun sosmed dan rekening boleh dilewati dan diisi nanti. */
export function OnboardingWizard({ name, whatsapp, accounts, bank, initialStep }: Props) {
  const router = useRouter();
  const [step, setStep] = useState(initialStep);
  const [finishing, setFinishing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function finish() {
    setFinishing(true);
    setError(null);
    const res = await postJson<{ message?: string }>("/api/clipper/onboarding", {});
    if (!res.ok) {
      setFinishing(false);
      setError(res.message);
      return;
    }
    router.replace("/dashboard");
    router.refresh();
  }

  return (
    <Card>
      <div className="border-b border-slate-100 px-4 py-3.5 sm:px-5 sm:py-4">
        <StepIndicator current={step} />
      </div>

      <CardBody className="space-y-5">
        {step === 0 ? <WhatsAppStep name={name} onDone={() => setStep(1)} /> : null}

        {step === 1 ? (
          <div className="space-y-5">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Tambahkan akun sosial media</h2>
              <p className="mt-1 text-tremor-default text-slate-500">
                Video hanya bisa disetor dari akun yang sudah terverifikasi. Bisa ditambahkan sekarang atau nanti.
              </p>
            </div>
            <div className="flex gap-3 rounded-tremor-default border border-blue-200 bg-blue-50 px-4 py-3 text-tremor-default text-blue-900">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" aria-hidden />
              <ol className="list-decimal space-y-0.5 pl-4">
                <li>Tambahkan akun beserta URL profilnya.</li>
                <li>Salin kode verifikasi (contoh MK-123456) dan tempel di bio akun.</li>
                <li>Admin memeriksa bio Anda, biasanya kurang dari 1x24 jam.</li>
              </ol>
            </div>
            <SocialAccountsManager accounts={accounts} />
            <StepFooter>
              <Button type="button" onClick={() => setStep(2)} variant={accounts.length === 0 ? "outline" : "default"}>
                {accounts.length === 0 ? "Lewati, isi nanti" : "Lanjut"}
              </Button>
            </StepFooter>
          </div>
        ) : null}

        {step === 2 ? (
          <div className="space-y-5">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Rekening pembayaran</h2>
              <p className="mt-1 text-tremor-default text-slate-500">
                Tujuan transfer saat Anda menarik saldo. Tanpa rekening, saldo belum bisa ditarik, tetapi tetap bisa diisi nanti.
              </p>
            </div>
            <BankAccountForm
              initial={bank}
              onboarding={{ onSaved: () => setStep(SUMMARY), onSkip: () => setStep(SUMMARY) }}
            />
          </div>
        ) : null}

        {step === SUMMARY ? (
          <div className="space-y-5">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Akun Anda siap</h2>
              <p className="mt-1 text-tremor-default text-slate-500">
                Langkah yang belum diisi bisa dilengkapi kapan saja lewat menu Pengaturan di dashboard.
              </p>
            </div>

            <ul className="divide-y divide-slate-100 rounded-tremor-default border border-slate-200">
              <SummaryRow done label="Nomor WhatsApp" detail={whatsapp} />
              <SummaryRow
                done={accounts.length > 0}
                label="Akun sosial media"
                detail={
                  accounts.length > 0
                    ? `${accounts.length} akun ditambahkan`
                    : "Belum ditambahkan. Video baru bisa disetor setelah akun terverifikasi."
                }
              />
              <SummaryRow
                done={Boolean(bank)}
                label="Rekening pembayaran"
                detail={bank ? `${bank.bankName} · ${bank.accountNumber}` : "Belum diisi. Saldo bisa ditarik setelah rekening ditambahkan."}
              />
            </ul>

            {error ? (
              <p className="text-tremor-label text-red-600" role="alert">
                {error}
              </p>
            ) : null}

            <StepFooter>
              <Button type="button" onClick={finish} pending={finishing}>
                {finishing ? "Membuka dashboard..." : "Masuk ke dashboard"}
              </Button>
            </StepFooter>
          </div>
        ) : null}
      </CardBody>

      <div className="border-t border-slate-100 px-4 py-3 text-center sm:px-5">
        <button
          type="button"
          onClick={() => void signOut({ callbackUrl: "/login" })}
          className="text-tremor-label text-slate-500 underline-offset-2 hover:text-slate-800 hover:underline"
        >
          Keluar dari akun
        </button>
      </div>
    </Card>
  );
}

function WhatsAppStep({ name, onDone }: { name: string; onDone: () => void }) {
  const { pending, run } = useApiAction();
  const [whatsapp, setWhatsapp] = useState("");
  const [error, setError] = useState<string | null>(null);

  return (
    <form
      className="space-y-5"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        const parsed = whatsappSchema.safeParse(whatsapp);
        if (!parsed.success) {
          setError(parsed.error.issues[0]?.message ?? "Nomor WhatsApp tidak valid");
          return;
        }
        setError(null);
        void run(() => postJson("/api/clipper/profile", { name, whatsapp: parsed.data }), {
          success: "Nomor WhatsApp disimpan",
          onSuccess: onDone,
        });
      }}
    >
      <div>
        <h2 className="text-base font-semibold text-slate-900">Nomor WhatsApp Anda</h2>
        <p className="mt-1 text-tremor-default text-slate-500">Wajib diisi. Admin menghubungi lewat nomor ini jika ada kendala pembayaran.</p>
      </div>
      <Field label="Nomor WhatsApp" htmlFor="ob-wa" error={error ?? undefined}>
        <Input
          id="ob-wa"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          placeholder="08xxxxxxxxxx"
          value={whatsapp}
          onChange={(e) => setWhatsapp(e.target.value)}
          autoFocus
        />
      </Field>
      <StepFooter>
        <Button type="submit" pending={pending} disabled={!whatsapp.trim()}>
          {pending ? "Menyimpan..." : "Simpan dan lanjut"}
        </Button>
      </StepFooter>
    </form>
  );
}

function StepFooter({ children }: { children: ReactNode }) {
  return <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">{children}</div>;
}

function StepIndicator({ current }: { current: number }) {
  return (
    <ol className="flex items-center gap-2 sm:gap-3" aria-label="Langkah onboarding">
      {STEPS.map((label, i) => {
        const done = i < current;
        const active = i === current;
        return (
          <li key={label} aria-current={active ? "step" : undefined} className="flex min-w-0 flex-1 items-center gap-2">
            <span
              className={cn(
                "flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold",
                done && "bg-emerald-500 text-white",
                active && "bg-blue-600 text-white",
                !done && !active && "bg-slate-200 text-slate-500",
              )}
            >
              {done ? <Check className="h-3.5 w-3.5" aria-hidden /> : i + 1}
            </span>
            <span className={cn("truncate text-tremor-label sm:text-sm", active ? "font-semibold text-slate-900" : "text-slate-500")}>{label}</span>
            {i < STEPS.length - 1 ? <span className="ml-1 hidden h-px flex-1 bg-slate-200 sm:block" aria-hidden /> : null}
          </li>
        );
      })}
    </ol>
  );
}

function SummaryRow({ done, label, detail }: { done: boolean; label: string; detail: string }) {
  return (
    <li className="flex items-start gap-3 px-3 py-3 sm:px-4">
      <span
        className={cn(
          "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full",
          done ? "bg-emerald-500 text-white" : "border border-slate-300 bg-white",
        )}
        aria-hidden
      >
        {done ? <Check className="h-3 w-3" /> : null}
      </span>
      <div className="min-w-0">
        <p className="text-tremor-default font-medium text-slate-900">{label}</p>
        <p className="break-words text-tremor-label text-slate-500">{detail}</p>
      </div>
    </li>
  );
}
