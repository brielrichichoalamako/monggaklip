import type { ReactNode } from "react";
import type { BrandView } from "@/lib/siteContent/schema";
import { BadgesProvider } from "@/components/shell/BadgesProvider";
import { PanduanProvider } from "@/components/clipper/PanduanGuide";
import { BottomNav, MobileNav, Sidebar, type ShellVariant } from "@/components/shell/Sidebar";

export function AppShell({
  variant,
  user,
  badges,
  brand,
  children,
}: {
  variant: ShellVariant;
  user: { name: string; email: string; avatarUrl?: string | null; roleLabel: string };
  badges: Record<string, number>;
  brand: BrandView;
  children: ReactNode;
}) {
  const hasBottomNav = variant === "clipper";
  const shell = (
    <div className="app-canvas min-h-dvh">
      <Sidebar variant={variant} user={user} brand={brand} />
      <MobileNav variant={variant} user={user} brand={brand} />
      <div className="lg:pl-64">
        <main
          className={
            hasBottomNav
              ? "mx-auto w-full max-w-7xl px-4 pb-[calc(5.5rem+env(safe-area-inset-bottom))] pt-5 sm:px-6 sm:pt-6 lg:px-8 lg:py-10"
              : "mx-auto w-full max-w-7xl px-4 pb-[calc(2rem+env(safe-area-inset-bottom))] pt-5 sm:px-6 sm:pt-6 lg:px-8 lg:py-10"
          }
        >
          {children}
        </main>
      </div>
      {hasBottomNav ? <BottomNav variant={variant} /> : null}
    </div>
  );
  return (
    <BadgesProvider variant={variant} initial={badges}>
      {variant === "clipper" ? <PanduanProvider>{shell}</PanduanProvider> : shell}
    </BadgesProvider>
  );
}
