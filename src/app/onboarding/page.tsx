import { redirect } from "next/navigation";
import { LogoMark } from "@/components/ui/brand";
import { OnboardingWizard } from "@/components/clipper/OnboardingWizard";
import { requireRole } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { toBrandView } from "@/lib/siteContent/resolve";
import { getLandingContent } from "@/services/siteContent";
import { getProfile } from "@/services/clippers";
import { getBankAccount } from "@/services/wallet";

export const metadata = { title: "Selamat datang" };
export const dynamic = "force-dynamic";

/** Onboarding clipper setelah verifikasi email. Sudah selesai/dilewati -> dashboard. */
export default async function OnboardingPage() {
  const user = await requireRole("CLIPPER");
  const [profile, bank, accounts, content] = await Promise.all([
    getProfile(user.id),
    getBankAccount(user.id),
    prisma.socialAccount.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      include: { _count: { select: { submissions: true } } },
    }),
    getLandingContent(),
  ]);

  if (profile?.onboardingDoneAt) redirect("/dashboard");

  const whatsapp = profile?.whatsapp ?? "";
  const brand = toBrandView(content.brand);
  // Mulai dari langkah pertama yang belum terisi, supaya pengguna yang sudah sebagian mengisi tidak mengulang.
  const initialStep = !whatsapp ? 0 : accounts.length === 0 ? 1 : bank ? 3 : 2;

  return (
    <main className="app-canvas min-h-dvh">
      <div className="mx-auto w-full max-w-xl px-4 pb-[max(2rem,env(safe-area-inset-bottom))] pt-[max(1.25rem,env(safe-area-inset-top))] sm:px-6 sm:pt-12">
        <div className="mb-6 flex items-center gap-2.5 sm:mb-8">
          <LogoMark logoUrl={brand.logoUrl} />
          {!brand.logoUrl || brand.showName ? <span className="text-base font-semibold tracking-tight text-slate-900">{brand.name}</span> : null}
        </div>

        <h1 className="text-balance text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl">
          Selamat datang, {user.name.split(" ")[0]}
        </h1>
        <p className="mt-1.5 max-w-lg text-sm leading-relaxed text-slate-500">
          Tiga langkah singkat sebelum mulai menyetor video. Langkah yang dilewati bisa diisi nanti dari Pengaturan.
        </p>

        <div className="mt-6">
          <OnboardingWizard
            name={user.name}
            whatsapp={whatsapp}
            initialStep={initialStep}
            bank={bank ? { bankName: bank.bankName, accountNumber: bank.accountNumber, accountHolderName: bank.accountHolderName } : null}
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
        </div>
      </div>
    </main>
  );
}
