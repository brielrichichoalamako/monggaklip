// Konfigurasi Auth.js yang AMAN untuk edge (middleware).
// Jangan import Prisma atau bcrypt di file ini. Provider dengan database ada di src/auth.ts.

import type { NextAuthConfig, Session } from "next-auth";
import { NextResponse } from "next/server";

export const authConfig = {
  // Wajib untuk reverse proxy LiteSpeed/lsnode di Hostinger agar AUTH_URL / Host header dipercaya.
  trustHost: true,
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
        // Jangan lempar clipper ke /dashboard: layout dashboard bisa me-redirect balik dan loop.
        if (role !== "ADMIN") return NextResponse.redirect(new URL("/akses-ditolak", request.nextUrl));
        return true;
      }

      if (pathname.startsWith("/akses-ditolak")) {
        if (!isLoggedIn) return false;
        return true;
      }

      if (pathname.startsWith("/dashboard")) {
        if (!isLoggedIn) return false;
        if (role === "ADMIN") return NextResponse.redirect(new URL("/admin", request.nextUrl));
        return true;
      }

      // Redirect tamu dari /login dan /register dilakukan di Server Component (cek DB),
      // bukan di edge middleware, supaya cookie JWT basi tidak memicu redirect loop.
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
