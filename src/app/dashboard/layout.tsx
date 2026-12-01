import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth/session";
import { ROLE_LABELS } from "@/lib/constants";
import { toBrandView } from "@/lib/siteContent/resolve";
import { getLandingContent } from "@/services/siteContent";
import { AppShell } from "@/components/shell/AppShell";
import { getOnboardingStatus, getProfile } from "@/services/clippers";

export const dynamic = "force-dynamic";

export default async function ClipperLayout({ children }: { children: ReactNode }) {
  const user = await requireRole("CLIPPER");
  const [onboarding, content, profile] = await Promise.all([getOnboardingStatus(user.id), getLandingContent(), getProfile(user.id)]);

  // Nomor WhatsApp wajib, dan clipper baru menyelesaikan onboarding dulu (boleh dilewati per langkah).
  if (!profile?.whatsapp || !profile.onboardingDoneAt) redirect("/onboarding");

  const settingsTodo = (onboarding.hasBankAccount ? 0 : 1) + (onboarding.verifiedAccounts > 0 ? 0 : 1);

  return (
    <AppShell
      variant="clipper"
      user={{ name: user.name, email: user.email, roleLabel: ROLE_LABELS[user.role] }}
      badges={{ settings: settingsTodo }}
      brand={toBrandView(content.brand)}
    >
      {children}
    </AppShell>
  );
}
