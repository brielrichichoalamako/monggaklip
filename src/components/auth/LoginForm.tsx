"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { signIn } from "next-auth/react";
import { loginSchema, type LoginInput } from "@/lib/validations/auth";
import { postJson } from "@/lib/client/api";
import { AuthDivider, AuthLink, FormAlert, authLinkClass } from "@/components/auth/authKit";
import { AuthButton, AuthField, GoogleButton } from "@/components/auth/AuthControls";

const REMEMBER_KEY = "mk_remember_email";

const ERROR_MESSAGES: Record<string, string> = {
  EMAIL_NOT_VERIFIED: "Email Anda belum diverifikasi. Cek kotak masuk, atau kirim ulang verifikasi di bawah.",
  ACCOUNT_DISABLED: "Akun Anda telah dinonaktifkan atau diblokir (ban) oleh admin. Hubungi admin jika Anda merasa ini keliru.",
  CredentialsSignin: "Email atau password salah.",
  OAuthAccountNotLinked: "Email ini sudah terdaftar dengan password. Masuk dengan email dan password.",
  OAuthSignin: "Login Google gagal dimulai. Coba lagi.",
  OAuthCallback: "Login Google gagal. Coba lagi.",
  AccessDenied: "Akses ditolak. Pastikan email Google Anda sudah terverifikasi.",
};

function safeCallbackUrl(raw: string | null): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//") || raw.startsWith("/\\")) return "/dashboard";
  return raw;
}

export function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const callbackUrl = safeCallbackUrl(params.get("callbackUrl"));
  // Auth.js mengarahkan balik ke /login?error=KODE saat login Google gagal.
  const urlError = params.get("error");
  const accountDeleted = params.get("deleted") === "1";
  const [serverError, setServerError] = useState<string | null>(
    urlError ? (ERROR_MESSAGES[urlError] ?? "Login gagal. Coba lagi.") : null,
  );
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [remember, setRemember] = useState(false);

  const {
    register,
    handleSubmit,
    getValues,
    setValue,
    formState: { errors },
  } = useForm<LoginInput>({ resolver: zodResolver(loginSchema), defaultValues: { email: "", password: "" } });

  useEffect(() => {
    try {
      const saved = localStorage.getItem(REMEMBER_KEY);
      if (saved) {
        setValue("email", saved);
        setRemember(true);
      }
    } catch {
      /* penyimpanan browser tidak tersedia */
    }
  }, [setValue]);

  async function onSubmit(values: LoginInput) {
    setPending(true);
    setServerError(null);
    setErrorCode(null);

    try {
      if (remember) localStorage.setItem(REMEMBER_KEY, values.email);
      else localStorage.removeItem(REMEMBER_KEY);
    } catch {
      /* abaikan */
    }

    const result = await signIn("credentials", {
      email: values.email,
      password: values.password,
      redirect: false,
    });

    if (!result || result.error) {
      setPending(false);
      const code = result?.code ?? result?.error ?? "CredentialsSignin";
      setErrorCode(code);
      setServerError(ERROR_MESSAGES[code] ?? ERROR_MESSAGES.CredentialsSignin ?? "Login gagal.");
      return;
    }

    router.replace(callbackUrl);
    router.refresh();
  }

  return (
    <div>
      <form className="space-y-4" onSubmit={handleSubmit(onSubmit)} noValidate>
        <AuthField field="email" autoComplete="username" error={errors.email?.message} {...register("email")} />
        <AuthField
          field="password"
          error={errors.password?.message}
          labelAction={
            <AuthLink href="/forgot-password" className="text-xs">
              Lupa password?
            </AuthLink>
          }
          {...register("password")}
        />

        <label className="flex cursor-pointer items-center gap-2.5 text-sm text-slate-700">
          <input
            type="checkbox"
            checked={remember}
            onChange={(e) => setRemember(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-blue-600 accent-blue-600 focus:ring-blue-500"
          />
          Ingat email saya
        </label>

        <FormAlert tone="success" message={accountDeleted && !serverError ? "Akun Anda telah berhasil dihapus." : null} />
        <FormAlert tone="error" message={serverError} />

        {errorCode === "EMAIL_NOT_VERIFIED" ? <ResendLink email={getValues("email")} /> : null}

        <AuthButton type="submit" pending={pending}>
          {pending ? "Memproses..." : "Masuk"}
        </AuthButton>
      </form>

      <AuthDivider />

      <GoogleButton callbackUrl={callbackUrl} label="Masuk dengan Google" disabled={pending} />
    </div>
  );
}

function ResendLink({ email }: { email: string }) {
  const [state, setState] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  return (
    <div className="text-sm">
      <button
        type="button"
        disabled={pending}
        className={`${authLinkClass} disabled:opacity-60`}
        onClick={async () => {
          setPending(true);
          try {
            const res = await postJson<{ message?: string }>("/api/auth/resend-verification", { email });
            setState(res.ok ? (res.message ?? "Tautan baru sudah dikirim.") : res.message);
          } finally {
            setPending(false);
          }
        }}
      >
        {pending ? "Mengirim..." : "Kirim ulang email verifikasi"}
      </button>
      {state ? <p className="mt-1 text-slate-500">{state}</p> : null}
    </div>
  );
}
