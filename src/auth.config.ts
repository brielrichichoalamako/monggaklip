// Konfigurasi Auth.js yang AMAN untuk edge (middleware).
// Jangan import Prisma atau bcrypt di file ini. Provider dengan database ada di src/auth.ts.

import type { NextAuthConfig, Session } from "next-auth";
import { NextResponse } from "next/server";

export const authConfig = {
  session: { strategy: "jwt", maxAge: 30 * 24 * 60 * 60 },
  pages: {
    signIn: "/login",
    error: "/login",
  },
  providers: [],
  callbacks: {
    authorized({ auth, request }) {
      const { pathname } = request.nextUrl;
      const isLoggedIn = Boolean(auth?.user);
      const role = auth?.user?.role;

      if (pathname.startsWith("/admin")) {
        if (!isLoggedIn) return false;
        if (role !== "ADMIN") return NextResponse.redirect(new URL("/dashboard", request.nextUrl));
        return true;
      }

      if (pathname.startsWith("/dashboard")) {
        if (!isLoggedIn) return false;
        if (role === "ADMIN") return NextResponse.redirect(new URL("/admin", request.nextUrl));
        return true;
      }

      // Halaman tamu: kalau sudah login, arahkan ke area yang sesuai.
      if (pathname === "/login" || pathname === "/register") {
        if (isLoggedIn) {
          const target = role === "ADMIN" ? "/admin" : "/dashboard";
          return NextResponse.redirect(new URL(target, request.nextUrl));
        }
        return true;
      }

      return true;
    },
    session({ session, token }) {
      const id = typeof token.id === "string" ? token.id : "";
      // Akun dinonaktifkan / belum verifikasi sejak login: sesi dianggap tidak ada.
      if (token.revoked || !id) {
        return { expires: session.expires } as unknown as Session;
      }
      const role = token.role === "ADMIN" ? "ADMIN" : "CLIPPER";
      session.user = { ...session.user, id, role };
      return session;
    },
  },
} satisfies NextAuthConfig;
