"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { forgotPasswordSchema } from "@/lib/validations/auth";
import { postJson } from "@/lib/client/api";
import { FormAlert } from "@/components/auth/authKit";
import { AuthButton, AuthField } from "@/components/auth/AuthControls";

type Values = { email: string };

export function ForgotPasswordForm() {
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const { register, handleSubmit, formState: { errors } } = useForm<Values>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: "" },
  });

  async function onSubmit(values: Values) {
    setPending(true);
    setError(null);
    const res = await postJson<{ message?: string }>("/api/auth/forgot-password", values);
    setPending(false);
    if (!res.ok) return setError(res.message);
    setMessage(res.message ?? "Jika email terdaftar, tautan reset sudah dikirim.");
  }

  return (
    <form className="space-y-4" onSubmit={handleSubmit(onSubmit)} noValidate>
      <AuthField field="email" error={errors.email?.message} {...register("email")} />
      <FormAlert tone="error" message={error} />
      <FormAlert tone="success" message={message} />
      <AuthButton type="submit" pending={pending}>
        {pending ? "Mengirim..." : "Kirim tautan reset"}
      </AuthButton>
    </form>
  );
}
