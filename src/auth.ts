import NextAuth, { CredentialsSignin } from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import bcrypt from "bcryptjs";
import { authConfig } from "@/auth.config";
import { prisma } from "@/lib/prisma";
import { loginSchema } from "@/lib/validations/auth";
import { SESSION_USER_REFRESH_MS, type Role } from "@/lib/constants";

class EmailNotVerifiedError extends CredentialsSignin {
  override code = "EMAIL_NOT_VERIFIED";
}

class AccountDisabledError extends CredentialsSignin {
  override code = "ACCOUNT_DISABLED";
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      name: "Email & Password",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(raw) {
        const parsed = loginSchema.safeParse(raw);
        if (!parsed.success) return null;

        const { email, password } = parsed.data;
        const user = await prisma.user.findUnique({ where: { email } });

        // Selalu jalankan bcrypt agar waktu respons tidak membocorkan keberadaan email.
        const hash = user?.passwordHash ?? "$2a$10$invalidinvalidinvalidinvalidinvalidinvalidinvalidinv";
        const passwordOk = await bcrypt.compare(password, hash);

        if (!user || !user.passwordHash || !passwordOk) return null;
        if (!user.isActive) throw new AccountDisabledError();
        if (!user.emailVerified) throw new EmailNotVerifiedError();

        return { id: user.id, name: user.name, email: user.email, image: user.image, role: user.role as Role };
      },
    }),
    Google({
      clientId: process.env.AUTH_GOOGLE_ID,
      clientSecret: process.env.AUTH_GOOGLE_SECRET,
      allowDangerousEmailAccountLinking: false,
    }),
  ],
  callbacks: {
    ...authConfig.callbacks,

    async signIn({ user, account, profile }) {
      if (account?.provider !== "google") return true;

      // Google adalah sumber verifikasi email. Tolak jika email belum diverifikasi Google.
      const email = typeof profile?.email === "string" ? profile.email.toLowerCase() : null;
      if (!email || profile?.email_verified !== true) return false;

      const googleId = account.providerAccountId;
      const name = (typeof profile?.name === "string" && profile.name) || user.name || email.split("@")[0] || "Pengguna";
      const image = typeof profile?.picture === "string" ? profile.picture : user.image ?? null;

      // Prioritaskan akun yang sudah tertaut ke Google ini; jika belum ada, padankan lewat email
      // sehingga satu orang bisa masuk lewat Google maupun form email + password.
      const existing =
        (await prisma.user.findUnique({ where: { googleId } })) ?? (await prisma.user.findUnique({ where: { email } }));

      if (existing) {
        if (!existing.isActive) return "/login?error=ACCOUNT_DISABLED";
        // Akun form yang emailnya belum diverifikasi bisa saja dibuat orang lain dengan email ini
        // (pre-hijacking). Saat pemilik sah masuk lewat Google, buang password lama itu; pemilik bisa
        // membuat password sendiri lewat "Lupa password".
        const dropUnverifiedPassword = !existing.emailVerified && Boolean(existing.passwordHash);
        const updated = await prisma.user.update({
          where: { id: existing.id },
          data: {
            googleId: existing.googleId ?? googleId,
            emailVerified: existing.emailVerified ?? new Date(),
            image: existing.image ?? image,
            ...(dropUnverifiedPassword ? { passwordHash: null } : {}),
          },
        });
        user.id = updated.id;
        user.role = updated.role as Role;
        return true;
      }

      const created = await prisma.user.create({
        data: {
          name,
          email,
          googleId,
          image,
          emailVerified: new Date(),
          role: "CLIPPER",
          isActive: true,
        },
      });
      user.id = created.id;
      user.role = created.role as Role;
      return true;
    },

    async jwt({ token, user, trigger }) {
      if (user?.id) {
        token.id = user.id;
        token.role = (user.role as Role | undefined) ?? token.role;
        token.checkedAt = 0; // paksa cek database di bawah
      }

      const lastChecked = typeof token.checkedAt === "number" ? token.checkedAt : 0;
      const due = Date.now() - lastChecked > SESSION_USER_REFRESH_MS;
      if (token.id && (due || trigger === "update")) {
        const dbUser = await prisma.user.findUnique({
          where: { id: token.id },
          select: { role: true, isActive: true, emailVerified: true },
        });
        token.revoked = !dbUser || !dbUser.isActive || !dbUser.emailVerified;
        if (dbUser) token.role = dbUser.role as Role;
        token.checkedAt = Date.now();
      }

      return token;
    },
  },
});
