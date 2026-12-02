import type { ReactNode } from "react";
import { requireRole } from "@/lib/auth/session";
import { resolveAvatarUrl } from "@/lib/avatar";
import { ROLE_LABELS } from "@/lib/constants";
import { toBrandView } from "@/lib/siteContent/resolve";
import { getLandingContent } from "@/services/siteContent";
import { AppShell } from "@/components/shell/AppShell";
import { getAdminBadges } from "@/services/navBadges";

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const user = await requireRole("ADMIN");
  const [content, badges] = await Promise.all([getLandingContent(), getAdminBadges()]);

  return (
    <AppShell
      variant="admin"
      user={{
        name: user.name,
        email: user.email,
        avatarUrl: resolveAvatarUrl(user.image, user.id),
        roleLabel: ROLE_LABELS[user.role],
      }}
      badges={badges}
      brand={toBrandView(content.brand)}
    >
      {children}
    </AppShell>
  );
}
