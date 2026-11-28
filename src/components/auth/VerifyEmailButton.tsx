"use client";

import Link from "next/link";
import { useState } from "react";
import { postJson } from "@/lib/client/api";
import { Button } from "@/components/ui/button";
import { FormAlert } from "@/components/auth/AuthCard";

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
        <Link href="/login" className="block text-center text-sm font-medium text-blue-600 hover:underline">Masuk sekarang</Link>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <FormAlert tone="error" message={error} />
      <Button className="w-full" onClick={verify} disabled={pending}>
        {pending ? "Memverifikasi..." : "Verifikasi email saya"}
      </Button>
    </div>
  );
}
