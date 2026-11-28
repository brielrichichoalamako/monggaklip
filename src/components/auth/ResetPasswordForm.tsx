"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { resetPasswordSchema, type ResetPasswordInput } from "@/lib/validations/auth";
import { postJson } from "@/lib/client/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FieldError, FormAlert } from "@/components/auth/AuthCard";

export function ResetPasswordForm({ token }: { token: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [done, setDone] = useState(false);

  const { register, handleSubmit, formState: { errors } } = useForm<ResetPasswordInput>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { token, password: "", confirmPassword: "" },
  });

  async function onSubmit(values: ResetPasswordInput) {
    setPending(true);
    setError(null);
    const res = await postJson("/api/auth/reset-password", values);
    setPending(false);
    if (!res.ok) return setError(res.message);
    setDone(true);
    setTimeout(() => router.replace("/login"), 1500);
  }

  if (done) {
    return (
      <div className="space-y-4">
        <FormAlert tone="success" message="Password berhasil diubah. Mengarahkan ke halaman masuk..." />
        <Link href="/login" className="block text-center text-sm font-medium text-blue-600 hover:underline">Masuk sekarang</Link>
      </div>
    );
  }

  return (
    <form className="space-y-4" onSubmit={handleSubmit(onSubmit)} noValidate>
      <div>
        <label htmlFor="password" className="mb-1 block text-sm font-medium text-slate-700">Password baru</label>
        <Input id="password" type="password" autoComplete="new-password" {...register("password")} />
        <FieldError message={errors.password?.message} />
      </div>
      <div>
        <label htmlFor="confirmPassword" className="mb-1 block text-sm font-medium text-slate-700">Ulangi password baru</label>
        <Input id="confirmPassword" type="password" autoComplete="new-password" {...register("confirmPassword")} />
        <FieldError message={errors.confirmPassword?.message} />
      </div>
      <input type="hidden" {...register("token")} />
      <FormAlert tone="error" message={error} />
      <Button type="submit" className="w-full" disabled={pending}>
        {pending ? "Menyimpan..." : "Simpan password baru"}
      </Button>
    </form>
  );
}
