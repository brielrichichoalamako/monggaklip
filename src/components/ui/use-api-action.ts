"use client";

import { useState } from "react";
import { toast } from "sonner";
import { useAppTransition } from "@/components/ui/app-transition";
import type { ApiResult } from "@/lib/client/api";

/** Jalankan mutasi API: tampilkan toast, lalu refresh data Server Component. */
export function useApiAction() {
  const nav = useAppTransition();
  const [pending, setPending] = useState(false);

  async function run<T>(
    fn: () => Promise<ApiResult<T>>,
    opts: { success?: string; onSuccess?: (res: ApiResult<T> & { ok: true }) => void; refresh?: boolean } = {},
  ): Promise<boolean> {
    setPending(true);
    try {
      const res = await fn();
      if (!res.ok) {
        toast.error(res.message);
        return false;
      }
      toast.success(opts.success ?? res.message ?? "Berhasil disimpan");
      opts.onSuccess?.(res);
      if (opts.refresh !== false) nav.refresh();
      return true;
    } finally {
      setPending(false);
    }
  }

  return { pending, run };
}
