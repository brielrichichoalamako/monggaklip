import { Suspense, type ReactNode } from "react";
import { AnalyticsNav } from "@/components/admin/AnalyticsNav";
import { PageHeader } from "@/components/ui/page-header";
import { requireRole } from "@/lib/auth/session";

export default async function AdminAnalyticsLayout({ children }: { children: ReactNode }) {
  await requireRole("ADMIN");
  return (
    <>
      <PageHeader
        title="Analitik"
        description="Angka uang, clipper, kampanye, dan performa dipisah supaya tiap bagian tetap fokus."
      />
      <Suspense fallback={null}>
        <AnalyticsNav />
      </Suspense>
      {children}
    </>
  );
}
