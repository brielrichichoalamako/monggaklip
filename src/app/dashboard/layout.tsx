import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth/session";
import { resolveAvatarUrl } from "@/lib/avatar";
import { ROLE_LABELS } from "@/lib/constants";
import { toBrandView } from "@/lib/siteContent/resolve";
import { getLandingContent } from "@/services/siteContent";
import { AppShell } from "@/components/shell/AppShell";
import { getProfile } from "@/services/clippers";
import { getClipperBadges } from "@/services/navBadges";

export const dynamic = "force-dynamic";

export default async function ClipperLayout({ children }: { children: ReactNode }) {
  const user = await requireRole("CLIPPER");
  const [content, profile, badges] = await Promise.all([getLandingContent(), getProfile(user.id), getClipperBadges(user.id)]);

  // Nomor WhatsApp wajib, dan clipper baru menyelesaikan onboarding dulu (boleh dilewati per langkah).
  if (!profile?.whatsapp || !profile.onboardingDoneAt) redirect("/onboarding");


  return (
    <AppShell
      variant="clipper"
      user={{
        name: user.name,
        email: user.email,
        avatarUrl: resolveAvatarUrl(profile?.image ?? user.image, user.id),
        roleLabel: ROLE_LABELS[user.role],
      }}
      badges={badges}
      brand={toBrandView(content.brand)}
    >
      {children}
    </AppShell>
  );
}
