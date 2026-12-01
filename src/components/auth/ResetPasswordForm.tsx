"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { resetPasswordSchema, type ResetPasswordInput } from "@/lib/validations/auth";
import { postJson } from "@/lib/client/api";
import { AuthLink, FormAlert } from "@/components/auth/authKit";
import { AuthButton, AuthField } from "@/components/auth/AuthControls";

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
        <AuthLink href="/login" className="block text-center text-sm">Masuk sekarang</AuthLink>
      </div>
    );
  }

  return (
    <form className="space-y-4" onSubmit={handleSubmit(onSubmit)} noValidate>
      <AuthField field="resetPassword" id="password" error={errors.password?.message} {...register("password")} />
      <AuthField field="confirmPassword" error={errors.confirmPassword?.message} {...register("confirmPassword")} />
      <input type="hidden" {...register("token")} />
      <FormAlert tone="error" message={error} />
      <AuthButton type="submit" pending={pending}>
        {pending ? "Menyimpan..." : "Simpan password baru"}
      </AuthButton>
    </form>
  );
}
