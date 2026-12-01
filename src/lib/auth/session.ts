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
    select: { id: true, name: true, email: true, role: true, isActive: true, emailVerified: true },
  });
  if (!user || !user.isActive || !user.emailVerified) return null;

  return { id: user.id, name: user.name, email: user.email, role: user.role as Role };
});

export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

export async function requireRole(role: Role): Promise<CurrentUser> {
  const user = await requireUser();
  if (user.role !== role) redirect(user.role === "ADMIN" ? "/admin" : "/dashboard");
  return user;
}

/** Untuk Route Handler: kembalikan null alih-alih redirect. */
export async function getApiUser(requiredRole?: Role): Promise<CurrentUser | null> {
  const user = await getCurrentUser();
  if (!user) return null;
  if (requiredRole && user.role !== requiredRole) return null;
  return user;
}
