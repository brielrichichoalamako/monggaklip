/**
 * Seed awal: admin default, PlatformConfig "default", dan satu kampanye contoh.
 * Jalankan: npm run db:seed
 *
 * Env opsional:
 *   SEED_ADMIN_EMAIL    (default: admin@monggadreams.com)
 *   SEED_ADMIN_PASSWORD (jika kosong, dibuat acak dan dicetak sekali)
 */
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { randomBytes } from "node:crypto";

const prisma = new PrismaClient();

async function main() {
  const email = (process.env.SEED_ADMIN_EMAIL ?? "admin@monggadreams.com").trim().toLowerCase();
  let password = process.env.SEED_ADMIN_PASSWORD?.trim();
  let generated = false;
  if (!password) {
    password = randomBytes(12).toString("base64url");
    generated = true;
  }

  const passwordHash = await bcrypt.hash(password, 12);

  // Admin: langsung terverifikasi. Password hanya di-set saat pertama dibuat (tidak menimpa admin yang sudah ada).
  const admin = await prisma.user.upsert({
    where: { email },
    update: { role: "ADMIN", isActive: true, emailVerified: new Date() },
    create: {
      name: "Administrator",
      email,
      passwordHash,
      role: "ADMIN",
      isActive: true,
      emailVerified: new Date(),
    },
  });

  // Pastikan selalu ada satu admin utama: jika belum ada, admin seed yang dipakai.
  const primaryCount = await prisma.user.count({ where: { role: "ADMIN", isPrimaryAdmin: true } });
  if (primaryCount === 0) {
    await prisma.user.update({ where: { id: admin.id }, data: { isPrimaryAdmin: true } });
  }

  await prisma.platformConfig.upsert({
    where: { id: "default" },
    update: {},
    create: {
      id: "default",
      minWithdrawAmount: 50000,
      adminTransferFee: 0,
      supportedPlatforms: JSON.stringify({
        TIKTOK: { enabled: true, provider: "APIFY" },
        INSTAGRAM: { enabled: true, provider: "APIFY" },
        YOUTUBE: { enabled: true, provider: "APIFY" },
        FACEBOOK: { enabled: true, provider: "APIFY" },
      }),
      viewSyncMode: "HYBRID",
      verificationMode: "ADMIN_ONLY",
      dailyScrapeQuota: 150,
      scrapeIntervalHours: 12,
    },
  });

  // Kampanye contoh: hanya dibuat jika belum ada judul yang sama.
  const sampleTitle = "Kampanye Contoh - Launch Mongga Klip";
  const existingCampaign = await prisma.campaign.findFirst({ where: { title: sampleTitle } });
  if (!existingCampaign) {
    await prisma.campaign.create({
      data: {
        title: sampleTitle,
        description: "Kampanye contoh untuk menguji alur clipping. Ganti dengan kampanye sungguhan dari panel admin.",
        youtubeSourceUrl: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
        totalBudget: 5_000_000,
        usedBudget: 0,
        minViewsThreshold: 1000,
        maxEarnPerVideo: 500_000,
        cutoffMode: "TIME_LIMIT",
        cutoffDays: 14,
        status: "ACTIVE",
        platformRates: {
          create: [
            { platform: "TIKTOK", cpmRate: 15000, isEnabled: true },
            { platform: "INSTAGRAM", cpmRate: 12000, isEnabled: true },
            { platform: "YOUTUBE", cpmRate: 10000, isEnabled: true },
          ],
        },
      },
    });
  }

  console.info(`[seed] admin: ${admin.email} (role ${admin.role})`);
  if (generated) {
    console.info(`[seed] password admin dibuat acak: ${password}`);
    console.info("[seed] simpan sekarang. Ganti lewat reset password, lalu hapus dari log.");
  }
}

main()
  .catch((err) => {
    console.error("[seed] gagal", err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
