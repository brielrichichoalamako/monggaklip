import Link from "next/link";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

/**
 * Primitif visual halaman auth (SSOT gaya). Tanpa kode server dan tanpa state,
 * jadi aman dipakai oleh Server maupun Client Component.
 * Urutan pemakaian: authKit (gaya) -> AuthControls (input/tombol) -> form -> halaman.
 * Warna mengikuti dashboard dan landing: latar terang, kartu putih, aksen biru.
 */

export const authLinkClass =
  "rounded font-medium text-blue-600 underline-offset-4 hover:text-blue-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500";

export const authLabelClass = "mb-1.5 block text-sm font-medium text-slate-700";

export const authInputClass =
  "flex h-12 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 shadow-tremor-input placeholder:text-slate-400 transition-colors focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20 disabled:cursor-not-allowed disabled:opacity-50 sm:h-11";

/** Tautan standar halaman auth. */
export function AuthLink({ className, ...props }: ComponentProps<typeof Link>) {
  return <Link className={cn(authLinkClass, className)} {...props} />;
}

export function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return <p className="mt-1.5 text-xs text-red-600">{message}</p>;
}

export function FormAlert({ tone, message }: { tone: "error" | "success"; message?: string | null }) {
  if (!message) return null;
  const styles =
    tone === "error"
      ? "border-red-200 bg-red-50 text-red-700"
      : "border-emerald-200 bg-emerald-50 text-emerald-700";
  return (
    <div className={`rounded-xl border px-3 py-2 text-sm ${styles}`} role={tone === "error" ? "alert" : "status"}>
      {message}
    </div>
  );
}

export function AuthDivider({ label = "atau" }: { label?: string }) {
  return (
    <div className="relative my-5 flex items-center">
      <span className="h-px flex-1 bg-slate-200" />
      <span className="px-3 text-xs text-slate-400">{label}</span>
      <span className="h-px flex-1 bg-slate-200" />
    </div>
  );
}
