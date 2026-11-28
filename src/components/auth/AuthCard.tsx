import Link from "next/link";
import type { ReactNode } from "react";
import { APP_NAME } from "@/lib/constants";

type Props = {
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
};

/** Kartu auth gaya Tremor: putih, border slate-200, shadow tipis. */
export function AuthCard({ title, description, children, footer }: Props) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12">
      <div className="w-full max-w-md">
        <Link href="/" className="mb-6 block text-center text-lg font-semibold tracking-tight text-slate-900">
          {APP_NAME}
        </Link>
        <div className="rounded-tremor-default border border-slate-200 bg-white p-6 shadow-tremor-card sm:p-8">
          <h1 className="text-tremor-title font-semibold text-slate-900">{title}</h1>
          {description ? <p className="mt-1 text-tremor-default text-slate-500">{description}</p> : null}
          <div className="mt-6">{children}</div>
        </div>
        {footer ? <div className="mt-6 text-center text-tremor-default text-slate-500">{footer}</div> : null}
      </div>
    </main>
  );
}

export function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return <p className="mt-1 text-xs text-red-600">{message}</p>;
}

export function FormAlert({ tone, message }: { tone: "error" | "success"; message?: string | null }) {
  if (!message) return null;
  const styles =
    tone === "error"
      ? "border-red-200 bg-red-50 text-red-700"
      : "border-emerald-200 bg-emerald-50 text-emerald-700";
  return <div className={`rounded-tremor-small border px-3 py-2 text-sm ${styles}`} role={tone === "error" ? "alert" : "status"}>{message}</div>;
}
