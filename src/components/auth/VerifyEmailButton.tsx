"use client";

import { useState } from "react";
import { postJson } from "@/lib/client/api";
import { AuthLink, FormAlert } from "@/components/auth/authKit";
import { AuthButton } from "@/components/auth/AuthControls";

/** Verifikasi lewat POST agar pemindai tautan email tidak mengonsumsi token. */
export function VerifyEmailButton({ token }: { token: string }) {
  const [pending, setPending] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function verify() {
    setPending(true);
    setError(null);
    const res = await postJson("/api/auth/verify-email", { token });
    setPending(false);
    if (!res.ok) return setError(res.message);
    setDone(res.message ?? "Email berhasil diverifikasi.");
  }

  if (done) {
    return (
      <div className="space-y-4">
        <FormAlert tone="success" message={done} />
        <AuthLink href="/login" className="block text-center text-sm">Masuk sekarang</AuthLink>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <FormAlert tone="error" message={error} />
      <AuthButton onClick={verify} pending={pending}>
        {pending ? "Memverifikasi..." : "Verifikasi email saya"}
      </AuthButton>
    </div>
  );
}
