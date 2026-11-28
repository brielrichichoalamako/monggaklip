import NextAuth from "next-auth";
import { authConfig } from "@/auth.config";

// Middleware hanya memakai konfigurasi edge (tanpa Prisma).
// Pemeriksaan status akun ke database dilakukan di server (lihat src/lib/auth/session.ts).
export default NextAuth(authConfig).auth;

export const config = {
  matcher: ["/dashboard/:path*", "/admin/:path*", "/login", "/register"],
};
