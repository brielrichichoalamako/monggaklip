import { AuthCard } from "@/components/auth/AuthCard";
import { VerifyEmailButton } from "@/components/auth/VerifyEmailButton";

export const metadata = { title: "Verifikasi email" };

export default async function VerifyEmailPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;

  if (!token) {
    return (
      <AuthCard title="Tautan tidak lengkap" description="Buka tautan verifikasi langsung dari email yang kami kirim.">
        <p className="text-sm text-slate-600">Jika tautan sudah kedaluwarsa, masuk lalu minta kirim ulang verifikasi.</p>
      </AuthCard>
    );
  }

  return (
    <AuthCard title="Verifikasi email" description="Klik tombol di bawah untuk mengaktifkan akun Anda.">
      <VerifyEmailButton token={token} />
    </AuthCard>
  );
}
