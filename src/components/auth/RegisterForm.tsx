"use client";

import Link from "next/link";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { registerSchema, type RegisterInput } from "@/lib/validations/auth";
import { postJson } from "@/lib/client/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FieldError, FormAlert } from "@/components/auth/AuthCard";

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
        <p className="text-sm text-slate-600">
          Setelah email diverifikasi, Anda bisa masuk dengan email dan password tadi.
        </p>
        <Link href="/login" className="block text-center text-sm font-medium text-blue-600 hover:underline">
          Ke halaman masuk
        </Link>
      </div>
    );
  }

  return (
    <form className="space-y-4" onSubmit={handleSubmit(onSubmit)} noValidate>
      <div>
        <label htmlFor="name" className="mb-1 block text-sm font-medium text-slate-700">Nama lengkap</label>
        <Input id="name" autoComplete="name" {...register("name")} />
        <FieldError message={errors.name?.message} />
      </div>

      <div>
        <label htmlFor="email" className="mb-1 block text-sm font-medium text-slate-700">Email</label>
        <Input id="email" type="email" autoComplete="email" {...register("email")} />
        <FieldError message={errors.email?.message} />
      </div>

      <div>
        <label htmlFor="whatsapp" className="mb-1 block text-sm font-medium text-slate-700">
          Nomor WhatsApp <span className="font-normal text-slate-400">(opsional)</span>
        </label>
        <Input id="whatsapp" inputMode="tel" placeholder="08xxxxxxxxxx" {...register("whatsapp")} />
        <FieldError message={errors.whatsapp?.message} />
      </div>

      <div>
        <label htmlFor="password" className="mb-1 block text-sm font-medium text-slate-700">Password</label>
        <Input id="password" type="password" autoComplete="new-password" {...register("password")} />
        <p className="mt-1 text-xs text-slate-400">Minimal 8 karakter, berisi huruf dan angka.</p>
        <FieldError message={errors.password?.message} />
      </div>

      <FormAlert tone="error" message={error} />

      <Button type="submit" className="w-full" disabled={pending}>
        {pending ? "Mendaftar..." : "Daftar"}
      </Button>

      <p className="text-center text-xs text-slate-400">
        Dengan mendaftar, Anda menyetujui syarat dan ketentuan Mongga Klip.
      </p>
    </form>
  );
}
