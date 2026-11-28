import { AuthCard } from "@/components/auth/AuthCard";
import { ResetPasswordForm } from "@/components/auth/ResetPasswordForm";

export const metadata = { title: "Reset password" };

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;

  if (!token) {
    return (
      <AuthCard title="Tautan tidak valid" description="Minta tautan reset password baru dari halaman lupa password.">
        <p className="text-sm text-slate-600">Tautan reset hanya berlaku 1 jam dan sekali pakai.</p>
      </AuthCard>
    );
  }

  return (
    <AuthCard title="Buat password baru" description="Gunakan minimal 8 karakter, berisi huruf dan angka.">
      <ResetPasswordForm token={token} />
    </AuthCard>
  );
}
