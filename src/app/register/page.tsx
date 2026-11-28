import Link from "next/link";
import { AuthCard } from "@/components/auth/AuthCard";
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
          <Link href="/login" className="font-medium text-blue-600 hover:underline">Masuk</Link>
        </>
      }
    >
      <RegisterForm />
    </AuthCard>
  );
}
