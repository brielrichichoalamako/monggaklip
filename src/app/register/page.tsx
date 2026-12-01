import { AuthCard } from "@/components/auth/AuthCard";
import { AuthLink } from "@/components/auth/authKit";
import { RegisterForm } from "@/components/auth/RegisterForm";

export const metadata = { title: "Daftar" };

export default function RegisterPage() {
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
