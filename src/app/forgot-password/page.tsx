import Link from "next/link";
import { AuthCard } from "@/components/auth/AuthCard";
import { ForgotPasswordForm } from "@/components/auth/ForgotPasswordForm";

export const metadata = { title: "Lupa password" };

export default function ForgotPasswordPage() {
  return (
    <AuthCard
      title="Lupa password"
      description="Masukkan email akun Anda. Kami akan mengirim tautan untuk membuat password baru."
      footer={<Link href="/login" className="font-medium text-blue-600 hover:underline">Kembali ke halaman masuk</Link>}
    >
      <ForgotPasswordForm />
    </AuthCard>
  );
}
