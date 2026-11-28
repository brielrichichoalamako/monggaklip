"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { signIn } from "next-auth/react";
import { loginSchema, type LoginInput } from "@/lib/validations/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FieldError, FormAlert } from "@/components/auth/AuthCard";
import { postJson } from "@/lib/client/api";

const ERROR_MESSAGES: Record<string, string> = {
  EMAIL_NOT_VERIFIED: "Email Anda belum diverifikasi. Cek kotak masuk, atau kirim ulang verifikasi di bawah.",
  ACCOUNT_DISABLED: "Akun ini dinonaktifkan. Hubungi admin Mongga Klip.",
  CredentialsSignin: "Email atau password salah.",
  OAuthAccountNotLinked: "Email ini sudah terdaftar dengan password. Masuk dengan email dan password.",
  OAuthSignin: "Login Google gagal dimulai. Coba lagi.",
  OAuthCallback: "Login Google gagal. Coba lagi.",
  AccessDenied: "Akses ditolak. Pastikan email Google Anda sudah terverifikasi.",
};

export function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const callbackUrl = params.get("callbackUrl") ?? "/dashboard";
  const [serverError, setServerError] = useState<string | null>(null);
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const {
    register,
    handleSubmit,
    getValues,
    formState: { errors },
  } = useForm<LoginInput>({ resolver: zodResolver(loginSchema), defaultValues: { email: "", password: "" } });

  async function onSubmit(values: LoginInput) {
    setPending(true);
    setServerError(null);
    setErrorCode(null);

    const result = await signIn("credentials", {
      email: values.email,
      password: values.password,
      redirect: false,
    });

    setPending(false);

    if (!result || result.error) {
      const code = result?.error ?? "CredentialsSignin";
      setErrorCode(code);
      setServerError(ERROR_MESSAGES[code] ?? ERROR_MESSAGES.CredentialsSignin ?? "Login gagal.");
      return;
    }

    router.replace(callbackUrl);
    router.refresh();
  }

  return (
    <div className="space-y-5">
      <form className="space-y-4" onSubmit={handleSubmit(onSubmit)} noValidate>
        <div>
          <label htmlFor="email" className="mb-1 block text-sm font-medium text-slate-700">Email</label>
          <Input id="email" type="email" autoComplete="email" placeholder="nama@email.com" {...register("email")} />
          <FieldError message={errors.email?.message} />
        </div>

        <div>
          <div className="mb-1 flex items-center justify-between">
            <label htmlFor="password" className="block text-sm font-medium text-slate-700">Password</label>
            <Link href="/forgot-password" className="text-xs font-medium text-blue-600 hover:underline">
              Lupa password?
            </Link>
          </div>
          <Input id="password" type="password" autoComplete="current-password" {...register("password")} />
          <FieldError message={errors.password?.message} />
        </div>

        <FormAlert tone="error" message={serverError} />

        {errorCode === "EMAIL_NOT_VERIFIED" ? (
          <ResendLink email={getValues("email")} />
        ) : null}

        <Button type="submit" className="w-full" disabled={pending}>
          {pending ? "Memproses..." : "Masuk"}
        </Button>
      </form>

      <div className="relative">
        <div className="absolute inset-0 flex items-center"><span className="w-full border-t border-slate-200" /></div>
        <div className="relative flex justify-center text-xs uppercase"><span className="bg-white px-2 text-slate-400">atau</span></div>
      </div>

      <Button
        type="button"
        variant="outline"
        className="w-full"
        onClick={() => signIn("google", { callbackUrl })}
      >
        <GoogleMark />
        Masuk dengan Google
      </Button>
    </div>
  );
}

function ResendLink({ email }: { email: string }) {
  const [state, setState] = useState<string | null>(null);
  return (
    <div className="text-sm">
      <button
        type="button"
        className="font-medium text-blue-600 hover:underline"
        onClick={async () => {
          const res = await postJson<{ message?: string }>("/api/auth/resend-verification", { email });
          setState(res.ok ? (res.message ?? "Tautan baru sudah dikirim.") : res.message);
        }}
      >
        Kirim ulang email verifikasi
      </button>
      {state ? <p className="mt-1 text-slate-500">{state}</p> : null}
    </div>
  );
}

function GoogleMark() {
  return (
    <svg aria-hidden="true" width="16" height="16" viewBox="0 0 48 48">
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 36 26.7 37 24 37c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}
