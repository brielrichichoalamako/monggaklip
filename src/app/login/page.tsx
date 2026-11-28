import { Suspense } from "react";
import Link from "next/link";
import { AuthCard } from "@/components/auth/AuthCard";
import { LoginForm } from "@/components/auth/LoginForm";

export const metadata = { title: "Masuk" };

export default function LoginPage() {
  return (
    <AuthCard
      title="Masuk ke Mongga Klip"
      description="Masuk dengan email dan password, atau gunakan akun Google."
      footer={
        <>
          Belum punya akun?{" "}
          <Link href="/register" className="font-medium text-blue-600 hover:underline">Daftar</Link>
        </>
      }
    >
      <Suspense fallback={null}>
        <LoginForm />
      </Suspense>
    </AuthCard>
  );
}
