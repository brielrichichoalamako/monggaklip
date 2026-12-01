import "server-only";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { getAppUrl, optionalEnv } from "@/lib/env";
import { generateToken, hashToken } from "@/lib/auth/tokens";
import { sendEmail } from "@/lib/mail/brevo";
import { passwordResetEmail, verificationEmail } from "@/lib/mail/templates";
import {
  EMAIL_VERIFICATION_TTL_MS,
  PASSWORD_RESET_TTL_MS,
} from "@/lib/constants";
import type { RegisterInput, ResetPasswordInput } from "@/lib/validations/auth";

/**
 * Semua fungsi publik di sini mengembalikan hasil yang TIDAK membocorkan
 * apakah sebuah email terdaftar (anti user enumeration).
 */

const BCRYPT_ROUNDS = 12;

export async function registerUser(input: RegisterInput): Promise<void> {
  const existing = await prisma.user.findUnique({ where: { email: input.email } });

  // Email sudah ada: tidak membuat akun dan tidak memberi tahu pendaftar.
  // Route mengembalikan pesan generik yang sama dengan pendaftaran baru.
  if (existing) {
    return;
  }

  // SEMENTARA untuk uji coba: lewati verifikasi email jika SKIP_EMAIL_VERIFICATION=true.
  // Matikan (hapus variabelnya) sebelum produksi sungguhan.
  const skipVerification = optionalEnv("SKIP_EMAIL_VERIFICATION") === "true";

  const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);
  const user = await prisma.user.create({
    data: {
      name: input.name,
      email: input.email,
      whatsapp: input.whatsapp,
      passwordHash,
      role: "CLIPPER",
      isActive: true,
      emailVerified: skipVerification ? new Date() : null,
    },
  });

  if (!skipVerification) {
    await issueVerificationEmail(user.id, user.email, user.name);
  }
}

export async function issueVerificationEmail(userId: string, email: string, name: string): Promise<void> {
  // Batalkan token verifikasi lama yang belum dipakai.
  await prisma.verificationToken.updateMany({
    where: { userId, usedAt: null },
    data: { usedAt: new Date() },
  });

  const token = generateToken();
  await prisma.verificationToken.create({
    data: {
      userId,
      tokenHash: hashToken(token),
      expiresAt: new Date(Date.now() + EMAIL_VERIFICATION_TTL_MS),
    },
  });

  const url = `${getAppUrl()}/verify-email?token=${encodeURIComponent(token)}`;
  const mail = verificationEmail({ name, url, hours: EMAIL_VERIFICATION_TTL_MS / 3_600_000 });
  await sendEmail({ to: email, ...mail });
}

export type VerifyResult = { ok: true } | { ok: false; reason: "INVALID" | "EXPIRED" | "USED" };

export async function verifyEmailToken(token: string): Promise<VerifyResult> {
  const record = await prisma.verificationToken.findUnique({
    where: { tokenHash: hashToken(token) },
  });
  if (!record) return { ok: false, reason: "INVALID" };
  if (record.usedAt) return { ok: false, reason: "USED" };
  if (record.expiresAt.getTime() < Date.now()) return { ok: false, reason: "EXPIRED" };

  await prisma.$transaction([
    prisma.verificationToken.update({
      where: { id: record.id },
      data: { usedAt: new Date() },
    }),
    prisma.user.update({
      where: { id: record.userId },
      data: { emailVerified: new Date() },
    }),
  ]);

  return { ok: true };
}

export async function resendVerification(email: string): Promise<void> {
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || !user.passwordHash || user.emailVerified || !user.isActive) return;
  await issueVerificationEmail(user.id, user.email, user.name);
}

export async function requestPasswordReset(email: string): Promise<void> {
  const user = await prisma.user.findUnique({ where: { email } });
  // Akun Google-only boleh memakai alur ini untuk membuat password pertama,
  // sehingga bisa masuk lewat Google maupun form email + password.
  if (!user || !user.isActive) return;

  await prisma.passwordResetToken.updateMany({
    where: { userId: user.id, usedAt: null },
    data: { usedAt: new Date() },
  });

  const token = generateToken();
  await prisma.passwordResetToken.create({
    data: {
      userId: user.id,
      tokenHash: hashToken(token),
      expiresAt: new Date(Date.now() + PASSWORD_RESET_TTL_MS),
    },
  });

  const url = `${getAppUrl()}/reset-password?token=${encodeURIComponent(token)}`;
  const mail = passwordResetEmail({ name: user.name, url, minutes: PASSWORD_RESET_TTL_MS / 60_000 });
  await sendEmail({ to: user.email, ...mail });
}

export type ResetResult = { ok: true } | { ok: false; reason: "INVALID" | "EXPIRED" | "USED" };

export async function resetPassword(input: Pick<ResetPasswordInput, "token" | "password">): Promise<ResetResult> {
  const record = await prisma.passwordResetToken.findUnique({
    where: { tokenHash: hashToken(input.token) },
    include: { user: { select: { isActive: true } } },
  });
  if (!record) return { ok: false, reason: "INVALID" };
  if (record.usedAt) return { ok: false, reason: "USED" };
  if (record.expiresAt.getTime() < Date.now()) return { ok: false, reason: "EXPIRED" };
  if (!record.user.isActive) return { ok: false, reason: "INVALID" };

  const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);

  await prisma.$transaction([
    prisma.user.update({
      where: { id: record.userId },
      data: {
        passwordHash,
        // Pemilik email yang berhasil reset juga membuktikan kepemilikan email.
        emailVerified: new Date(),
      },
    }),
    prisma.passwordResetToken.updateMany({
      where: { userId: record.userId, usedAt: null },
      data: { usedAt: new Date() },
    }),
  ]);

  return { ok: true };
}
