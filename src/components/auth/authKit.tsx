import Link from "next/link";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

/**
 * Primitif visual halaman auth (SSOT gaya). Tanpa kode server dan tanpa state,
 * jadi aman dipakai oleh Server maupun Client Component.
 * Urutan pemakaian: authKit (gaya) -> AuthControls (input/tombol) -> form -> halaman.
 */

export const authLinkClass =
  "font-medium text-sky-300 underline-offset-4 hover:text-sky-200 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300 rounded";

export const authLabelClass = "mb-1.5 block text-sm font-medium text-slate-200";

export const authInputClass =
  "flex h-12 w-full rounded-lg border border-slate-600/60 sm:h-11 bg-slate-700/40 px-3 text-sm text-white placeholder:text-slate-500 transition-colors focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-400/30 disabled:cursor-not-allowed disabled:opacity-50";

/** Tautan standar halaman auth. */
export function AuthLink({ className, ...props }: ComponentProps<typeof Link>) {
  return <Link className={cn(authLinkClass, className)} {...props} />;
}

export function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return <p className="mt-1.5 text-xs text-red-300">{message}</p>;
}

export function FormAlert({ tone, message }: { tone: "error" | "success"; message?: string | null }) {
  if (!message) return null;
  const styles =
    tone === "error"
      ? "border-red-400/30 bg-red-500/10 text-red-200"
      : "border-emerald-400/30 bg-emerald-500/10 text-emerald-200";
  return (
    <div className={`rounded-lg border px-3 py-2 text-sm ${styles}`} role={tone === "error" ? "alert" : "status"}>
      {message}
    </div>
  );
}

export function AuthDivider({ label = "atau" }: { label?: string }) {
  return (
    <div className="relative my-5 flex items-center">
      <span className="h-px flex-1 bg-slate-700/70" />
      <span className="px-3 text-xs text-slate-400">{label}</span>
      <span className="h-px flex-1 bg-slate-700/70" />
    </div>
  );
}
