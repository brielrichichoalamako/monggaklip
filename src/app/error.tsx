"use client";

import { useEffect } from "react";
import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="flex min-h-[60vh] flex-col items-center justify-center px-6 text-center">
      <span className="flex h-11 w-11 items-center justify-center rounded-full bg-red-50 text-red-600">
        <AlertTriangle className="h-5 w-5" aria-hidden />
      </span>
      <h1 className="mt-4 text-xl font-semibold text-slate-900">Terjadi kesalahan</h1>
      <p className="mt-2 max-w-sm text-sm text-slate-500">
        Halaman gagal dimuat. Coba lagi, dan hubungi admin jika masalah berlanjut.
        {error.digest ? <span className="mt-1 block text-xs text-slate-400">Kode: {error.digest}</span> : null}
      </p>
      <Button className="mt-6" onClick={reset}>
        Coba lagi
      </Button>
    </main>
  );
}
