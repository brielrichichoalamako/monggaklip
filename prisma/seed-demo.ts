/**
 * Data demo untuk pengembangan lokal: dua clipper, akun sosmed, setoran, riwayat views,
 * ledger, dan penarikan. Menolak jalan di production.
 * Jalankan setelah seed utama: npm run db:seed:demo
 */
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();
const DAY = 24 * 60 * 60 * 1000;
const DEMO_PASSWORD = "Demo12345!";

/** "YYYY-MM" menurut WIB (UTC+7), sama dengan periodKeyOf di src/lib/period.ts. */
function periodKeyOf(date: Date) {
  return new Date(date.getTime() + 7 * 60 * 60 * 1000).toISOString().slice(0, 7);
}

function daysAgo(d: number, hour = 10) {
  const t = new Date(Date.now() - d * DAY);
  t.setHours(hour, 0, 0, 0);
  return t.getTime() > Date.now() ? new Date(Date.now() - 60_000) : t;
}

async function ensureCampaigns() {
  const podcastTitle = "Podcast Highlights - Ngobrol Bisnis Eps. 42";
  let podcast = await prisma.campaign.findFirst({ where: { title: podcastTitle }, include: { platformRates: true } });
  if (!podcast) {
    podcast = await prisma.campaign.create({
      data: {
        title: podcastTitle,
        description:
          "Potong momen paling menarik dari episode podcast ini menjadi klip 20-60 detik.\n\nWajib: subtitle Bahasa Indonesia, sebut nama podcast di caption, dan tag akun resmi.\nDilarang: reupload penuh tanpa edit, musik berhak cipta.",
        youtubeSourceUrl: "https://www.youtube.com/watch?v=jNQXAC9IVRw",
        materialsUrl: "https://drive.google.com/drive/folders/demo-materials",
        totalBudget: 10_000_000,
        minViewsThreshold: 2000,
        maxEarnPerVideo: 750_000,
        cutoffMode: "BUDGET_EXHAUSTED",
        endDate: new Date(Date.now() + 30 * DAY),
        status: "ACTIVE",
        platformRates: {
          create: [
            { platform: "TIKTOK", cpmRate: 18000, isEnabled: true },
            { platform: "INSTAGRAM", cpmRate: 14000, isEnabled: true },
            { platform: "YOUTUBE", cpmRate: 9000, isEnabled: false },
          ],
        },
      },
      include: { platformRates: true },
    });
  }
  const launch = await prisma.campaign.findFirst({ where: { status: "ACTIVE", NOT: { id: podcast.id } }, include: { platformRates: true } });
  return [podcast, launch].filter((c): c is NonNullable<typeof c> => Boolean(c));
}

async function createClipper(input: { name: string; email: string; bank: [string, string] }) {
  return prisma.user.create({
    data: {
      name: input.name,
      email: input.email,
      passwordHash: await bcrypt.hash(DEMO_PASSWORD, 12),
      role: "CLIPPER",
      emailVerified: new Date(),
      whatsapp: "081234567890",
      bankAccount: { create: { bankName: input.bank[0], accountNumber: input.bank[1], accountHolderName: input.name } },
    },
  });
}

async function main() {
  if (process.env.NODE_ENV === "production") throw new Error("seed-demo tidak boleh dijalankan di production");

  if (await prisma.user.findUnique({ where: { email: "demo@monggaklip.test" } })) {
    console.info("[seed-demo] data demo sudah ada, dilewati");
    return;
  }

  const campaigns = await ensureCampaigns();
  const [podcast, launch] = campaigns;
  if (!podcast) throw new Error("kampanye demo gagal dibuat");

  const demo = await createClipper({ name: "Dimas Pratama", email: "demo@monggaklip.test", bank: ["BCA", "1234567890"] });
  const rina = await createClipper({ name: "Rina Kusuma", email: "rina@monggaklip.test", bank: ["DANA", "081298765432"] });

  const [tiktok, insta] = await Promise.all([
    prisma.socialAccount.create({
      data: { userId: demo.id, platform: "TIKTOK", username: "dimas.clips", profileUrl: "https://www.tiktok.com/@dimas.clips", verificationCode: "MK-100001", status: "VERIFIED", verifiedAt: daysAgo(20) },
    }),
    prisma.socialAccount.create({
      data: { userId: demo.id, platform: "INSTAGRAM", username: "dimas.clips", profileUrl: "https://www.instagram.com/dimas.clips", verificationCode: "MK-100002", status: "VERIFIED", verifiedAt: daysAgo(18) },
    }),
    prisma.socialAccount.create({
      data: { userId: demo.id, platform: "YOUTUBE", username: "dimasclips", profileUrl: "https://www.youtube.com/@dimasclips", verificationCode: "MK-100003", status: "PENDING" },
    }),
  ]);
  const rinaTiktok = await prisma.socialAccount.create({
    data: { userId: rina.id, platform: "TIKTOK", username: "rinakusuma", profileUrl: "https://www.tiktok.com/@rinakusuma", verificationCode: "MK-100004", status: "VERIFIED", verifiedAt: daysAgo(6) },
  });
  await prisma.socialAccount.create({
    data: { userId: rina.id, platform: "INSTAGRAM", username: "rina.kusuma", profileUrl: "https://www.instagram.com/rina.kusuma", verificationCode: "MK-100005", status: "PENDING" },
  });

  type Plan = {
    campaign: (typeof campaigns)[number];
    account: typeof tiktok;
    url: string;
    platformId: string;
    startDay: number;
    views: number[];
  };
  const plans: Plan[] = [
    { campaign: podcast, account: tiktok, url: "https://www.tiktok.com/@dimas.clips/video/7400000000000000001", platformId: "7400000000000000001", startDay: 13, views: [1200, 5400, 12800, 21000, 30500, 38200, 44100, 52300] },
    { campaign: podcast, account: insta, url: "https://www.instagram.com/reel/DemoReel001/", platformId: "DemoReel001", startDay: 9, views: [900, 3100, 7600, 11800, 16400, 19900] },
    { campaign: podcast, account: tiktok, url: "https://www.tiktok.com/@dimas.clips/video/7400000000000000002", platformId: "7400000000000000002", startDay: 5, views: [2500, 9800, 18400, 26100] },
  ];
  if (launch) {
    plans.push({ campaign: launch, account: tiktok, url: "https://www.tiktok.com/@dimas.clips/video/7400000000000000003", platformId: "7400000000000000003", startDay: 11, views: [800, 2600, 6900, 13300, 18800, 24200, 27900] });
  }

  let totalEarned = 0;
  for (const p of plans) {
    const rate = p.campaign.platformRates.find((r) => r.platform === p.account.platform);
    const cpm = Number(rate?.cpmRate ?? 0);
    const threshold = p.campaign.minViewsThreshold;
    const sub = await prisma.clipSubmission.create({
      data: {
        campaignId: p.campaign.id,
        clipperId: demo.id,
        socialAccountId: p.account.id,
        platform: p.account.platform,
        videoUrl: p.url,
        videoPlatformId: p.platformId,
        status: "APPROVED",
        publishedAt: daysAgo(p.startDay, 9),
        createdAt: daysAgo(p.startDay, 8),
      },
    });

    let paidViews = 0;
    let earned = 0;
    let previous = 0;
    for (const [i, recorded] of p.views.entries()) {
      const at = daysAgo(p.startDay - Math.round(((i + 1) * p.startDay) / p.views.length), 12 + (i % 6));
      const payable = recorded >= threshold ? recorded - paidViews : 0;
      const cap = p.campaign.maxEarnPerVideo ? Number(p.campaign.maxEarnPerVideo) - earned : Infinity;
      const amount = Math.max(0, Math.min(cap, Math.round((payable / 1000) * cpm * 100) / 100));
      const snap = await prisma.viewSnapshot.create({
        data: { submissionId: sub.id, recordedViews: recorded, deltaViews: recorded - previous, calculatedEarnings: amount, cpmApplied: cpm, source: i % 3 === 2 ? "ADMIN_MANUAL" : "AUTO_SCRAPER", createdAt: at, observedAt: at, periodKey: periodKeyOf(at) },
      });
      if (amount > 0) {
        await prisma.walletLedger.create({
          data: { userId: demo.id, type: "EARNING_CREDIT", amount, referenceId: snap.id, description: `Views ${p.campaign.title.slice(0, 40)} (+${(recorded - paidViews).toLocaleString("id-ID")})`, createdAt: at },
        });
        paidViews = recorded;
        earned += amount;
      }
      previous = recorded;
    }
    await prisma.clipSubmission.update({
      where: { id: sub.id },
      data: { currentViews: previous, paidViews, totalEarned: earned, lastScrapedAt: daysAgo(0, 8) },
    });
    await prisma.campaign.update({ where: { id: p.campaign.id }, data: { usedBudget: { increment: earned } } });
    totalEarned += earned;
  }

  await prisma.clipSubmission.create({
    data: { campaignId: podcast.id, clipperId: demo.id, socialAccountId: insta.id, platform: "INSTAGRAM", videoUrl: "https://www.instagram.com/reel/DemoReel002/", videoPlatformId: "DemoReel002", status: "REJECTED", rejectionReason: "Klip tidak menyertakan subtitle sesuai brief.", createdAt: daysAgo(4) },
  });
  await prisma.clipSubmission.create({
    data: { campaignId: podcast.id, clipperId: demo.id, socialAccountId: tiktok.id, platform: "TIKTOK", videoUrl: "https://www.tiktok.com/@dimas.clips/video/7400000000000000004", videoPlatformId: "7400000000000000004", createdAt: daysAgo(0, 7) },
  });
  await prisma.clipSubmission.create({
    data: { campaignId: podcast.id, clipperId: rina.id, socialAccountId: rinaTiktok.id, platform: "TIKTOK", videoUrl: "https://www.tiktok.com/@rinakusuma/video/7400000000000000005", videoPlatformId: "7400000000000000005", createdAt: daysAgo(1) },
  });

  const paidAmount = Math.min(500_000, Math.floor(totalEarned / 2 / 1000) * 1000);
  if (paidAmount >= 50_000) {
    const payout = await prisma.payoutRequest.create({
      data: {
        userId: demo.id,
        amountRequested: paidAmount,
        adminFee: 0,
        netTransferAmount: paidAmount,
        bankSnapshot: JSON.stringify({ bankName: "BCA", accountNumber: "1234567890", accountHolderName: demo.name }),
        status: "APPROVED_PAID",
        adminNotes: "Transfer BCA berhasil.",
        processedAt: daysAgo(2, 15),
        createdAt: daysAgo(3, 20),
      },
    });
    await prisma.walletLedger.create({
      data: { userId: demo.id, type: "WITHDRAW_DEBIT", amount: -paidAmount, referenceId: payout.id, description: "Penarikan saldo", createdAt: daysAgo(3, 20) },
    });
  }

  console.info(`[seed-demo] clipper: demo@monggaklip.test dan rina@monggaklip.test, password ${DEMO_PASSWORD}`);
  console.info(`[seed-demo] total pendapatan demo: Rp${Math.round(totalEarned).toLocaleString("id-ID")}`);
}

main()
  .catch((err) => {
    console.error("[seed-demo] gagal", err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
