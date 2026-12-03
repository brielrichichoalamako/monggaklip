import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import type { Role } from "@/lib/constants";

export type CurrentUser = {
  id: string;
  name: string;
  email: string;
  image: string | null;
  role: Role;
};

/**
 * Ambil user aktif untuk Server Component / Route Handler.
 * Memeriksa ulang status ke database (bukan hanya JWT), supaya akun yang
 * dinonaktifkan langsung kehilangan akses. Di-cache per request (layout + page memanggilnya).
 */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const session = await auth();
  if (!session?.user?.id) return null;

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { id: true, name: true, email: true, image: true, role: true, isActive: true, emailVerified: true },
  });
  if (!user || !user.isActive || !user.emailVerified) return null;

  return { id: user.id, name: user.name, email: user.email, image: user.image, role: user.role as Role };
});

export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (user) return user;

  // Bedakan akun yang dinonaktifkan/di-ban admin agar pengguna mendapat pemberitahuan jelas di halaman login.
  const session = await auth();
  if (session?.user?.id) {
    const dbUser = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { isActive: true },
    });
    if (dbUser && !dbUser.isActive) {
      redirect(`/api/auth/clear-session?next=${encodeURIComponent("/login?error=ACCOUNT_DISABLED")}`);
    }
  }

  // Lewat clear-session agar cookie JWT basi ikut terhapus sebelum masuk /login.
  redirect("/api/auth/clear-session");
}

export async function requireRole(role: Role): Promise<CurrentUser> {
  const user = await requireUser();
  if (user.role !== role) {
    // Admin yang nyasar ke area clipper tetap pulang ke panelnya.
    // Clipper yang membuka /admin tidak dilempar ke /dashboard, supaya tidak tabrakan
    // dengan middleware (JWT admin vs data clipper) yang me-redirect balik.
    if (user.role === "ADMIN") redirect("/admin");
    redirect("/akses-ditolak");
  }
  return user;
}

/** Untuk Route Handler: kembalikan null alih-alih redirect. */
export async function getApiUser(requiredRole?: Role): Promise<CurrentUser | null> {
  const user = await getCurrentUser();
  if (!user) return null;
  if (requiredRole && user.role !== requiredRole) return null;
  return user;
}
