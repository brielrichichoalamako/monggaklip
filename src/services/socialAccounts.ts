import "server-only";
import { randomInt } from "node:crypto";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { isUniqueViolation, ServiceError } from "@/lib/errors";
import { isFacebookUrl, parseFacebookProfileUrl } from "@/lib/facebook";
import { paginate, type Paginated } from "@/lib/pagination";
import {
  PLATFORM_LABELS,
  VERIFICATION_CODE_PREFIX,
  type Platform,
  type SocialAccountStatus,
} from "@/lib/constants";
import type { SocialAccountCreateInput } from "@/lib/validations/social-account";

const PROFILE_HOSTS: Record<Platform, string[]> = {
  TIKTOK: ["tiktok.com"],
  INSTAGRAM: ["instagram.com"],
  YOUTUBE: ["youtube.com"],
  FACEBOOK: ["facebook.com"],
};

function assertProfileUrl(platform: Platform, raw: string) {
  let url: URL;
  try {
    url = new URL(raw);
    if (url.protocol !== "https:") throw new Error();
  } catch {
    throw new ServiceError("URL profil harus diawali https://");
  }
  const host = platform === "FACEBOOK" && isFacebookUrl(url)
    ? "facebook.com"
    : url.hostname.toLowerCase().replace(/^www\.|^m\./, "");
  if (!PROFILE_HOSTS[platform].includes(host)) {
    throw new ServiceError(`URL profil harus dari ${PROFILE_HOSTS[platform].join(" / ")} untuk ${PLATFORM_LABELS[platform]}`);
  }
  return url;
}

async function generateUniqueCode(): Promise<string> {
  for (let i = 0; i < 8; i++) {
    const code = `${VERIFICATION_CODE_PREFIX}-${randomInt(100_000, 1_000_000)}`;
    const exists = await prisma.socialAccount.findUnique({ where: { verificationCode: code }, select: { id: true } });
    if (!exists) return code;
  }
  throw new ServiceError("Gagal membuat kode verifikasi. Coba lagi.", 500);
}

export async function createSocialAccount(userId: string, input: SocialAccountCreateInput) {
  const url = assertProfileUrl(input.platform, input.profileUrl);
  let profileUrl = input.profileUrl;
  if (input.platform === "FACEBOOK") {
    const profile = parseFacebookProfileUrl(url);
    if (!profile) throw new ServiceError("Gunakan link profil atau Halaman Facebook yang lengkap");
    if (profile.username !== input.username) throw new ServiceError("Username atau ID Facebook harus sesuai dengan URL profil");
    profileUrl = profile.profileUrl;
  }

  const takenByOther = await prisma.socialAccount.findFirst({
    where: { platform: input.platform, username: input.username, status: "VERIFIED", userId: { not: userId } },
    select: { id: true },
  });
  if (takenByOther) throw new ServiceError("Akun ini sudah terverifikasi oleh pengguna lain");

  const count = await prisma.socialAccount.count({ where: { userId } });
  if (count >= 15) throw new ServiceError("Maksimal 15 akun sosial media per pengguna");

  try {
    return await prisma.socialAccount.create({
      data: {
        userId,
        platform: input.platform,
        username: input.username,
        profileUrl,
        verificationCode: await generateUniqueCode(),
        status: "PENDING",
      },
    });
  } catch (err) {
    if (isUniqueViolation(err)) throw new ServiceError("Akun ini sudah Anda tambahkan");
    throw err;
  }
}

/** Akun boleh dihapus selama belum dipakai untuk setoran. */
export async function deleteSocialAccount(userId: string, id: string) {
  const account = await prisma.socialAccount.findFirst({
    where: { id, userId },
    include: { _count: { select: { submissions: true } } },
  });
  if (!account) throw new ServiceError("Akun tidak ditemukan", 404);
  if (account._count.submissions > 0) throw new ServiceError("Akun sudah dipakai untuk setoran, tidak bisa dihapus");
  await prisma.socialAccount.delete({ where: { id } });
}

export async function listSocialAccountsForUser(userId: string) {
  return prisma.socialAccount.findMany({ where: { userId }, orderBy: { createdAt: "desc" } });
}

export async function listVerifiedAccountsForUser(userId: string) {
  return prisma.socialAccount.findMany({
    where: { userId, status: "VERIFIED" },
    orderBy: [{ platform: "asc" }, { username: "asc" }],
  });
}

export type AdminSocialAccountRow = Prisma.SocialAccountGetPayload<{
  include: { user: { select: { id: true; name: true; email: true } } };
}>;

export async function listSocialAccountsAdmin(params: {
  status?: SocialAccountStatus;
  q?: string;
  page: number;
}): Promise<Paginated<AdminSocialAccountRow>> {
  const where: Prisma.SocialAccountWhereInput = {
    ...(params.status ? { status: params.status } : {}),
    ...(params.q
      ? {
          OR: [
            { username: { contains: params.q } },
            { verificationCode: { contains: params.q } },
            { user: { email: { contains: params.q } } },
            { user: { name: { contains: params.q } } },
          ],
        }
      : {}),
  };
  const total = await prisma.socialAccount.count({ where });
  const pg = paginate(params.page, total);
  const items = await prisma.socialAccount.findMany({
    where,
    orderBy: { createdAt: params.status === "PENDING" ? "asc" : "desc" },
    skip: pg.skip,
    take: pg.take,
    include: { user: { select: { id: true, name: true, email: true } } },
  });
  return { items, total, page: pg.page, pageCount: pg.pageCount };
}

export async function reviewSocialAccount(id: string, decision: "VERIFIED" | "REJECTED") {
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM SocialAccount WHERE id = ${id} FOR UPDATE`;
    const account = await tx.socialAccount.findUnique({
      where: { id },
      include: { user: { select: { name: true, email: true } } },
    });
    if (!account) throw new ServiceError("Akun tidak ditemukan", 404);
    if (account.status === decision) throw new ServiceError("Status akun sudah sama");

    if (decision === "VERIFIED") {
      const other = await tx.socialAccount.findFirst({
        where: { platform: account.platform, username: account.username, status: "VERIFIED", id: { not: id } },
        select: { id: true },
      });
      if (other) throw new ServiceError("Username ini sudah terverifikasi untuk pengguna lain");
    }

    if (decision === "REJECTED") {
      const active = await tx.clipSubmission.count({
        where: { socialAccountId: id, status: { in: ["PENDING_REVIEW", "APPROVED"] } },
      });
      if (active > 0) throw new ServiceError("Akun masih punya setoran aktif. Tolak setorannya dulu.");
    }

    const updated = await tx.socialAccount.update({
      where: { id },
      data: { status: decision, verifiedAt: decision === "VERIFIED" ? new Date() : null },
    });
    return { ...updated, user: account.user };
  });
}
