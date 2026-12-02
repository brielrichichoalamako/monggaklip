import "server-only";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { ServiceError, isUniqueViolation } from "@/lib/errors";
import { deleteMedia } from "@/lib/storage/media";
import type { AdminProfileInput, CreateAdminInput } from "@/lib/validations/profile";

const BCRYPT_ROUNDS = 12;

export type AdminRow = {
  id: string;
  name: string;
  email: string;
  isActive: boolean;
  isPrimaryAdmin: boolean;
  hasPassword: boolean;
  hasGoogle: boolean;
  createdAt: Date;
};

export type AdminList = {
  items: AdminRow[];
  /** true jika pengguna ini boleh menambah admin dan memilih admin utama. */
  canManage: boolean;
};

/**
 * Hanya admin utama yang boleh mengelola admin. Jika belum ada admin utama sama sekali
 * (mis. data lama), admin mana pun boleh menunjuknya supaya tidak terkunci.
 */
async function canManageAdmins(actorId: string): Promise<boolean> {
  const actor = await prisma.user.findUnique({
    where: { id: actorId },
    select: { role: true, isActive: true, isPrimaryAdmin: true },
  });
  if (!actor || actor.role !== "ADMIN" || !actor.isActive) return false;
  if (actor.isPrimaryAdmin) return true;
  const primary = await prisma.user.count({ where: { role: "ADMIN", isPrimaryAdmin: true, isActive: true } });
  return primary === 0;
}

async function assertCanManageAdmins(actorId: string) {
  if (!(await canManageAdmins(actorId))) {
    throw new ServiceError("Hanya admin utama yang bisa melakukan ini", 403);
  }
}

export async function listAdmins(actorId: string): Promise<AdminList> {
  const [users, canManage] = await Promise.all([
    prisma.user.findMany({
      where: { role: "ADMIN" },
      orderBy: [{ isPrimaryAdmin: "desc" }, { createdAt: "asc" }],
      select: {
        id: true,
        name: true,
        email: true,
        isActive: true,
        isPrimaryAdmin: true,
        passwordHash: true,
        googleId: true,
        createdAt: true,
      },
    }),
    canManageAdmins(actorId),
  ]);

  return {
    canManage,
    items: users.map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      isActive: u.isActive,
      isPrimaryAdmin: u.isPrimaryAdmin,
      hasPassword: Boolean(u.passwordHash),
      hasGoogle: Boolean(u.googleId),
      createdAt: u.createdAt,
    })),
  };
}

export async function createAdmin(actorId: string, input: CreateAdminInput) {
  await assertCanManageAdmins(actorId);

  const existing = await prisma.user.findUnique({ where: { email: input.email }, select: { role: true } });
  if (existing) {
    throw new ServiceError(
      existing.role === "ADMIN"
        ? "Email ini sudah terdaftar sebagai admin"
        : "Email ini sudah terdaftar sebagai clipper. Gunakan email lain untuk akun admin.",
      409,
    );
  }

  const passwordHash = input.password ? await bcrypt.hash(input.password, BCRYPT_ROUNDS) : null;
  try {
    return await prisma.user.create({
      data: {
        name: input.name,
        email: input.email,
        passwordHash,
        role: "ADMIN",
        isActive: true,
        // Admin dibuat langsung oleh admin utama, jadi tidak perlu verifikasi email lagi.
        emailVerified: new Date(),
      },
      select: { id: true, name: true, email: true },
    });
  } catch (err) {
    if (isUniqueViolation(err)) throw new ServiceError("Email ini sudah terdaftar", 409);
    throw err;
  }
}

/** Admin mengatur profilnya sendiri (nama, WhatsApp, dan foto profil). Email tidak bisa diubah dari sini. */
export async function updateAdminProfile(userId: string, input: AdminProfileInput) {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { role: true, isActive: true, image: true } });
  if (!user || user.role !== "ADMIN" || !user.isActive) throw new ServiceError("Akun admin tidak ditemukan", 404);
  const updated = await prisma.user.update({
    where: { id: userId },
    data: {
      name: input.name,
      whatsapp: input.whatsapp ?? null,
      ...(input.image !== undefined ? { image: input.image } : {}),
    },
    select: { id: true, name: true, whatsapp: true, image: true },
  });
  if (input.image !== undefined && user.image?.startsWith("avatars/") && user.image !== input.image) {
    await deleteMedia(user.image).catch(() => {});
  }
  return updated;
}

/** Jadikan satu admin sebagai admin utama. Admin utama sebelumnya menjadi admin biasa. */
export async function setPrimaryAdmin(actorId: string, targetId: string) {
  await assertCanManageAdmins(actorId);

  return prisma.$transaction(async (tx) => {
    const target = await tx.user.findUnique({
      where: { id: targetId },
      select: { id: true, name: true, role: true, isActive: true, isPrimaryAdmin: true },
    });
    if (!target || target.role !== "ADMIN") throw new ServiceError("Admin tidak ditemukan", 404);
    if (!target.isActive) throw new ServiceError("Akun admin ini nonaktif, tidak bisa dijadikan admin utama");
    if (target.isPrimaryAdmin) throw new ServiceError("Admin ini sudah menjadi admin utama");

    await tx.user.updateMany({ where: { isPrimaryAdmin: true }, data: { isPrimaryAdmin: false } });
    await tx.user.update({ where: { id: target.id }, data: { isPrimaryAdmin: true } });
    return { id: target.id, name: target.name };
  });
}
