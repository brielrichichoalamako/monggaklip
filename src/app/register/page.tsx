import { redirect } from "next/navigation";
import { AuthCard } from "@/components/auth/AuthCard";
import { AuthLink } from "@/components/auth/authKit";
import { RegisterForm } from "@/components/auth/RegisterForm";
import { getCurrentUser } from "@/lib/auth/session";

export const metadata = { title: "Daftar" };
export const dynamic = "force-dynamic";

export default async function RegisterPage() {
  const user = await getCurrentUser();
  if (user) redirect(user.role === "ADMIN" ? "/admin" : "/dashboard");

  return (
    <AuthCard
      title="Buat akun Clipper"
      description="Daftar dengan email. Kami akan mengirim tautan verifikasi."
      footer={
        <>
          Sudah punya akun?{" "}
          <AuthLink href="/login">Masuk</AuthLink>
        </>
      }
    >
      <RegisterForm />
    </AuthCard>
  );
}
