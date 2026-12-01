import { AuthCard } from "@/components/auth/AuthCard";
import { AuthLink } from "@/components/auth/authKit";
import { ForgotPasswordForm } from "@/components/auth/ForgotPasswordForm";

export const metadata = { title: "Lupa password" };

export default function ForgotPasswordPage() {
  return (
    <AuthCard
      title="Lupa password"
      description="Masukkan email akun Anda. Kami akan mengirim tautan untuk membuat password baru."
      footer={<AuthLink href="/login">Kembali ke halaman masuk</AuthLink>}
    >
      <ForgotPasswordForm />
    </AuthCard>
  );
}
