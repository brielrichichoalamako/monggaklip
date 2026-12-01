import type { ReactNode } from "react";
import { requireRole } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { ROLE_LABELS } from "@/lib/constants";
import { toBrandView } from "@/lib/siteContent/resolve";
import { getLandingContent } from "@/services/siteContent";
import { AppShell } from "@/components/shell/AppShell";
import { countPendingReadings } from "@/services/viewReadings";

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const user = await requireRole("ADMIN");
  const [content, submissions, socialAccounts, payouts, viewReadings] = await Promise.all([
    getLandingContent(),
    prisma.clipSubmission.count({ where: { status: "PENDING_REVIEW" } }),
    prisma.socialAccount.count({ where: { status: "PENDING" } }),
    prisma.payoutRequest.count({ where: { status: "PENDING" } }),
    countPendingReadings(),
  ]);

  return (
    <AppShell
      variant="admin"
      user={{ name: user.name, email: user.email, roleLabel: ROLE_LABELS[user.role] }}
      badges={{ submissions, socialAccounts, payouts, viewReadings }}
      brand={toBrandView(content.brand)}
    >
      {children}
    </AppShell>
  );
}
