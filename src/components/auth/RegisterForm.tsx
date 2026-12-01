"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { registerSchema, type RegisterInput } from "@/lib/validations/auth";
import { postJson } from "@/lib/client/api";
import { AuthDivider, AuthLink, FormAlert } from "@/components/auth/authKit";
import { AuthButton, AuthField, GoogleButton } from "@/components/auth/AuthControls";

export function RegisterForm() {
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<RegisterInput>({
    resolver: zodResolver(registerSchema),
    defaultValues: { name: "", email: "", whatsapp: "", password: "" },
  });

  async function onSubmit(values: RegisterInput) {
    setPending(true);
    setError(null);
    const res = await postJson<{ message?: string }>("/api/auth/register", values);
    setPending(false);

    if (!res.ok) {
      setError(res.message);
      return;
    }
    setMessage(res.message ?? "Tautan verifikasi sudah dikirim.");
  }

  if (message) {
    return (
      <div className="space-y-4">
        <FormAlert tone="success" message={message} />
        <p className="text-sm text-slate-300">
          Setelah email diverifikasi, Anda bisa masuk dengan email dan password tadi.
        </p>
        <AuthLink href="/login" className="block text-center text-sm">
          Ke halaman masuk
        </AuthLink>
      </div>
    );
  }

  return (
    <div>
      <form className="space-y-4" onSubmit={handleSubmit(onSubmit)} noValidate>
        <AuthField field="name" error={errors.name?.message} {...register("name")} />
        <AuthField field="email" error={errors.email?.message} {...register("email")} />
        <AuthField field="whatsapp" error={errors.whatsapp?.message} {...register("whatsapp")} />
        <AuthField field="newPassword" error={errors.password?.message} {...register("password")} />

        <FormAlert tone="error" message={error} />

        <AuthButton type="submit" pending={pending}>
          {pending ? "Mendaftar..." : "Daftar"}
        </AuthButton>

        <p className="text-center text-xs text-slate-400">
          Dengan mendaftar, Anda menyetujui syarat dan ketentuan.
        </p>
      </form>

      <AuthDivider />

      <GoogleButton label="Daftar dengan Google" disabled={pending} />
    </div>
  );
}
