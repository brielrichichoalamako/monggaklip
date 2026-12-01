import { Suspense } from "react";
import { AuthCard } from "@/components/auth/AuthCard";
import { AuthLink } from "@/components/auth/authKit";
import { LoginForm } from "@/components/auth/LoginForm";

export const metadata = { title: "Masuk" };

export default function LoginPage() {
  return (
    <AuthCard
      title="Masuk ke {brand}"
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
