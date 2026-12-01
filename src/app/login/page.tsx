import { Suspense } from "react";
import { AuthCard } from "@/components/auth/AuthCard";
import { AuthLink } from "@/components/auth/authKit";
import { LoginForm } from "@/components/auth/LoginForm";

export const metadata = { title: "Masuk" };

export default function LoginPage() {
  return (
    <AuthCard
      title="Masuk ke {brand}"
      description="Masuk dengan email dan password, atau gunakan akun Google."
      footer={
        <>
          Belum punya akun?{" "}
          <AuthLink href="/register">Daftar</AuthLink>
        </>
      }
    >
      <Suspense fallback={null}>
        <LoginForm />
      </Suspense>
    </AuthCard>
  );
}
