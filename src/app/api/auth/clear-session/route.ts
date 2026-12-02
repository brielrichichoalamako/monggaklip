import { NextResponse, type NextRequest } from "next/server";

const SESSION_COOKIES = [
  "authjs.session-token",
  "__Secure-authjs.session-token",
  "next-auth.session-token",
  "__Secure-next-auth.session-token",
] as const;

/**
 * Hapus cookie sesi yang sudah tidak valid di database (mis. akun dihapus/dinonaktifkan
 * atau database di-reset) lalu arahkan ke /login agar tidak terjadi redirect loop
 * antara middleware (JWT edge) dan Server Component (cek DB).
 */
export function GET(request: NextRequest) {
  const rawNext = request.nextUrl.searchParams.get("next");
  const nextPath = rawNext && rawNext.startsWith("/") && !rawNext.startsWith("//") ? rawNext : "/login";

  const response = NextResponse.redirect(new URL(nextPath, request.url));
  for (const name of SESSION_COOKIES) {
    response.cookies.set(name, "", {
      path: "/",
      maxAge: 0,
      httpOnly: true,
      sameSite: "lax",
      secure: name.startsWith("__Secure-"),
    });
  }
  return response;
}
