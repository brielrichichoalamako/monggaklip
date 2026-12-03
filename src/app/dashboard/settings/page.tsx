import { Info } from "lucide-react";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { ProfileForm } from "@/components/profile/ProfileForm";
import { BankAccountForm, SocialAccountsManager } from "@/components/clipper/SettingsForms";
import { DeleteAccountSection } from "@/components/clipper/DeleteAccountSection";
import { requireRole } from "@/lib/auth/session";
import { resolveAvatarUrl } from "@/lib/avatar";
import { prisma } from "@/lib/prisma";
import { getProfile } from "@/services/clippers";
import { getBankAccount } from "@/services/wallet";

export const metadata = { title: "Pengaturan" };

export default async function ClipperSettingsPage() {
  const user = await requireRole("CLIPPER");
  const [profile, bank, accounts] = await Promise.all([
    getProfile(user.id),
    getBankAccount(user.id),
    prisma.socialAccount.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      include: { _count: { select: { submissions: true } } },
    }),
  ]);

  return (
    <>
      <PageHeader title="Pengaturan" description="Lengkapi profil, rekening pembayaran, dan akun sosial media Anda." />
      <div className="space-y-4 sm:space-y-6">
        <Card>
          <CardHeader title="Profil" />
          <CardBody>
            <ProfileForm
              endpoint="/api/clipper/profile"
              idPrefix="clipper-profile"
              whatsappRequired
              whatsappHint="Wajib. Dipakai admin jika ada kendala pembayaran."
              initial={{
                name: profile?.name ?? user.name,
                email: user.email,
                whatsapp: profile?.whatsapp ?? "",
                avatarUrl: resolveAvatarUrl(profile?.image ?? user.image, user.id),
              }}
            />
          </CardBody>
        </Card>

        <Card id="rekening" className="scroll-mt-24">
          <CardHeader title="Rekening pembayaran" description="Data rekening dicatat saat penarikan diajukan, jadi perubahan di sini tidak memengaruhi penarikan yang sedang diproses." />
          <CardBody>
            <BankAccountForm initial={bank ? { bankName: bank.bankName, accountNumber: bank.accountNumber, accountHolderName: bank.accountHolderName } : null} />
          </CardBody>
        </Card>

        <Card id="akun-sosmed" className="scroll-mt-24">
          <CardHeader title="Akun sosial media" description="Video hanya bisa disetor dari akun yang sudah terverifikasi." />
          <CardBody className="space-y-5">
            <div className="flex gap-3 rounded-tremor-default border border-blue-200 bg-blue-50 px-4 py-3 text-tremor-default text-blue-900">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" aria-hidden />
              <ol className="list-decimal space-y-0.5 pl-4">
                <li>Tambahkan akun beserta URL profilnya.</li>
                <li>Salin kode verifikasi (contoh MK-123456) dan tempel di bio akun.</li>
                <li>Admin memeriksa bio Anda, biasanya kurang dari 1x24 jam.</li>
              </ol>
            </div>
            <SocialAccountsManager
              accounts={accounts.map((a) => ({
                id: a.id,
                platform: a.platform,
                username: a.username,
                profileUrl: a.profileUrl,
                verificationCode: a.verificationCode,
                status: a.status,
                submissionCount: a._count.submissions,
              }))}
            />
          </CardBody>
        </Card>

        <Card id="hapus-akun" className="scroll-mt-24 border-red-200/80">
          <CardHeader title="Zona bahaya" description="Penghapusan akun bersifat permanen dan tidak bisa dibatalkan." />
          <CardBody>
            <DeleteAccountSection />
          </CardBody>
        </Card>
      </div>
    </>
  );
}
