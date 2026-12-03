import "server-only";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { PAID_SUBMISSION_STATUSES } from "@/lib/constants";
import { ServiceError } from "@/lib/errors";
import { paginate, type Paginated } from "@/lib/pagination";
import { getHeldAmounts } from "@/services/wallet";
import { deleteMedia } from "@/lib/storage/media";
import type { ProfileInput } from "@/lib/validations/profile";

export type ClipperRow = {
  id: string;
  name: string;
  email: string;
  whatsapp: string | null;
  isActive: boolean;
  emailVerified: Date | null;
  createdAt: Date;
  hasBankAccount: boolean;
  verifiedAccounts: number;
  submissionCount: number;
  campaignsJoined: number;
  totalViews: number;
  totalEarned: number;
  balance: number;
};

export async function listClippers(params: { q?: string; status?: "active" | "inactive"; page: number }): Promise<Paginated<ClipperRow>> {
  const where: Prisma.UserWhereInput = {
    role: "CLIPPER",
    ...(params.status ? { isActive: params.status === "active" } : {}),
    ...(params.q ? { OR: [{ name: { contains: params.q } }, { email: { contains: params.q } }] } : {}),
  };
  const total = await prisma.user.count({ where });
  const pg = paginate(params.page, total);
  const users = await prisma.user.findMany({
    where,
    orderBy: { createdAt: "desc" },
    skip: pg.skip,
    take: pg.take,
    select: {
      id: true,
      name: true,
      email: true,
      whatsapp: true,
      isActive: true,
      emailVerified: true,
      createdAt: true,
      bankAccount: { select: { id: true } },
      _count: { select: { submissions: true, socialAccounts: { where: { status: "VERIFIED" } } } },
    },
  });

  const ids = users.map((u) => u.id);
  const [balances, subs, joined] = ids.length
    ? await Promise.all([
        prisma.walletLedger.groupBy({ by: ["userId"], where: { userId: { in: ids } }, _sum: { amount: true } }),
        prisma.clipSubmission.groupBy({
          by: ["clipperId"],
          where: { clipperId: { in: ids }, status: { in: [...PAID_SUBMISSION_STATUSES] } },
          _sum: { currentViews: true, totalEarned: true },
        }),
        prisma.$queryRaw<{ clipperId: string; n: unknown }[]>`
          SELECT clipperId, COUNT(DISTINCT campaignId) AS n FROM ClipSubmission
          WHERE clipperId IN (${Prisma.join(ids)}) AND status <> 'REJECTED'
          GROUP BY clipperId`,
      ])
    : [[], [], []];
  const heldMap = await getHeldAmounts(ids);
  const balanceMap = new Map(balances.map((b) => [b.userId, Number(b._sum.amount ?? 0) - (heldMap.get(b.userId) ?? 0)]));
  const subMap = new Map(subs.map((s) => [s.clipperId, s._sum]));
  const joinedMap = new Map(joined.map((j) => [j.clipperId, Number(j.n ?? 0)]));

  return {
    items: users.map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      whatsapp: u.whatsapp,
      isActive: u.isActive,
      emailVerified: u.emailVerified,
      createdAt: u.createdAt,
      hasBankAccount: Boolean(u.bankAccount),
      verifiedAccounts: u._count.socialAccounts,
      submissionCount: u._count.submissions,
      campaignsJoined: joinedMap.get(u.id) ?? 0,
      totalViews: subMap.get(u.id)?.currentViews ?? 0,
      totalEarned: Number(subMap.get(u.id)?.totalEarned ?? 0),
      balance: balanceMap.get(u.id) ?? 0,
    })),
    total,
    page: pg.page,
    pageCount: pg.pageCount,
  };
}

/** Profil clipper untuk halaman detail admin. */
export async function getClipperDetail(userId: string) {
  return prisma.user.findFirst({
    where: { id: userId, role: "CLIPPER" },
    select: {
      id: true,
      name: true,
      email: true,
      whatsapp: true,
      isActive: true,
      emailVerified: true,
      createdAt: true,
      bankAccount: { select: { bankName: true, accountNumber: true, accountHolderName: true } },
      socialAccounts: {
        where: { status: "VERIFIED" },
        orderBy: { createdAt: "asc" },
        select: { id: true, platform: true, username: true, profileUrl: true },
      },
    },
  });
}

export async function setUserActive(actorId: string, userId: string, isActive: boolean) {
  if (actorId === userId) throw new ServiceError("Anda tidak bisa mengubah status akun sendiri");
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { role: true } });
  if (!user) throw new ServiceError("Pengguna tidak ditemukan", 404);
  if (user.role === "ADMIN") throw new ServiceError("Status admin tidak bisa diubah dari sini");
  return prisma.user.update({ where: { id: userId }, data: { isActive }, select: { id: true, isActive: true } });
}

export async function getProfile(userId: string) {
  return prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      name: true,
      email: true,
      image: true,
      whatsapp: true,
      createdAt: true,
      passwordHash: true,
      googleId: true,
      onboardingDoneAt: true,
    },
  });
}

/** Tandai onboarding selesai (atau dilewati dari langkah terakhir). WhatsApp tetap wajib. */
export async function completeOnboarding(userId: string) {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { whatsapp: true } });
  if (!user?.whatsapp) throw new ServiceError("Lengkapi nomor WhatsApp terlebih dahulu");
  return prisma.user.update({
    where: { id: userId },
    data: { onboardingDoneAt: new Date() },
    select: { id: true, onboardingDoneAt: true },
  });
}

export async function updateProfile(userId: string, input: ProfileInput) {
  const prev = input.image !== undefined
    ? await prisma.user.findUnique({ where: { id: userId }, select: { image: true } })
    : null;

  const updated = await prisma.user.update({
    where: { id: userId },
    data: {
      name: input.name,
      whatsapp: input.whatsapp,
      ...(input.image !== undefined ? { image: input.image } : {}),
    },
    select: { id: true, name: true, whatsapp: true, image: true },
  });

  if (prev?.image?.startsWith("avatars/") && prev.image !== input.image) {
    await deleteMedia(prev.image).catch(() => {});
  }
  return updated;
}

/** Status kelengkapan akun clipper untuk checklist onboarding. */
export async function getOnboardingStatus(userId: string) {
  const [bank, verified, pendingAccounts, submissions] = await Promise.all([
    prisma.clipperBankAccount.findUnique({ where: { userId }, select: { id: true } }),
    prisma.socialAccount.count({ where: { userId, status: "VERIFIED" } }),
    prisma.socialAccount.count({ where: { userId, status: "PENDING" } }),
    prisma.clipSubmission.count({ where: { clipperId: userId } }),
  ]);
  return {
    hasBankAccount: Boolean(bank),
    verifiedAccounts: verified,
    pendingAccounts,
    submissionCount: submissions,
  };
}


/**
 * Hapus akun clipper atas permintaan sendiri.
 * - Ditolak jika masih ada pencairan yang berstatus PENDING.
 * - Jika belum punya riwayat setoran/ledger/payout/settlement -> hapus permanen dari database.
 * - Jika sudah punya riwayat keuangan -> nonaktifkan & anonimkan data pribadi agar catatan keuangan tetap utuh.
 */
export async function deleteClipperAccount(userId: string): Promise<void> {
  const oldAvatar = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM User WHERE id = ${userId} FOR UPDATE`;
    const user = await tx.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        role: true,
        isActive: true,
        image: true,
        _count: {
          select: {
            submissions: true,
            ledger: true,
            payouts: true,
            settlements: true,
          },
        },
      },
    });
    if (!user || user.role !== "CLIPPER" || !user.isActive) {
      throw new ServiceError("Akun tidak ditemukan", 404);
    }

    const pendingPayout = await tx.payoutRequest.count({
      where: { userId, status: "PENDING" },
    });
    if (pendingPayout > 0) {
      throw new ServiceError("Anda masih memiliki pencairan yang sedang diproses. Tunggu hingga selesai sebelum menghapus akun.");
    }

    const hasHistory =
      user._count.submissions > 0 ||
      user._count.ledger > 0 ||
      user._count.payouts > 0 ||
      user._count.settlements > 0;

    if (!hasHistory) {
      await tx.user.delete({ where: { id: userId } });
    } else {
      await tx.clipperBankAccount.deleteMany({ where: { userId } });
      await tx.verificationToken.deleteMany({ where: { userId } });
      await tx.passwordResetToken.deleteMany({ where: { userId } });
      await tx.socialAccount.deleteMany({
        where: { userId, submissions: { none: {} } },
      });
      await tx.user.update({
        where: { id: userId },
        data: {
          isActive: false,
          name: "Akun dihapus",
          email: `deleted-${userId}@deleted.local`,
          googleId: null,
          passwordHash: null,
          whatsapp: null,
          image: null,
          onboardingDoneAt: null,
        },
      });
    }

    return user.image && user.image.startsWith("avatars/") ? user.image : null;
  });

  if (oldAvatar) await deleteMedia(oldAvatar).catch(() => undefined);
}
