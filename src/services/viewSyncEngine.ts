import "server-only";
import { prisma } from "@/lib/prisma";
import {
  BUDGET_AUTO_PAUSE_RATIO,
  SYNC_BATCH_SIZE,
  VIEWS_PER_CPM_UNIT,
  type Platform,
  type SnapshotSource,
} from "@/lib/constants";import {
  applyEarningCaps,
  computeBillableDelta,
  computeRawEarnings,
  roundMoney,
  shouldPauseForBudget,
} from "@/lib/finance";
import { decideScrape, getEffectiveQuotaUsed, type PolicyConfig } from "@/lib/scrapePolicy";
import { getPlatformConfig } from "@/services/platformConfig";
import { getScraperAdapter, ScraperError } from "@/services/scraper";

/**
 * Mesin Delta Views. Satu-satunya tempat yang mengubah saldo, ledger, dan budget
 * sebagai hasil views. Dipanggil dari cron, tombol admin, dan input manual.
 */

export type SyncSummary = {
  startedAt: string;
  finishedAt: string;
  attempted: number;
  scraped: number;
  cutoffMarked: number;
  failed: number;
  skipped: Record<string, number>;
  quotaUsedToday: number;
  quotaLimit: number;
};

// Kunci sederhana di dalam proses: mencegah cron dan tombol admin jalan bersamaan.
let running = false;

export class SyncAlreadyRunningError extends Error {
  constructor() {
    super("Sinkronisasi views sedang berjalan. Coba lagi beberapa menit lagi.");
    this.name = "SyncAlreadyRunningError";
  }
}

export async function runViewSync(options: {
  triggeredByAdmin: boolean;
  batchSize?: number;
  now?: Date;
}): Promise<SyncSummary> {
  if (running) throw new SyncAlreadyRunningError();
  running = true;

  const now = options.now ?? new Date();
  const batchSize = Math.max(1, Math.min(options.batchSize ?? SYNC_BATCH_SIZE, 100));
  const summary: SyncSummary = {
    startedAt: now.toISOString(),
    finishedAt: now.toISOString(),
    attempted: 0,
    scraped: 0,
    cutoffMarked: 0,
    failed: 0,
    skipped: {},
    quotaUsedToday: 0,
    quotaLimit: 0,
  };

  try {
    const cfg = await getPlatformConfig();
    const policy: PolicyConfig = {
      viewSyncMode: cfg.viewSyncMode,
      dailyScrapeQuota: cfg.row.dailyScrapeQuota,
      scrapeIntervalHours: cfg.row.scrapeIntervalHours,
      quotaUsedToday: cfg.row.quotaUsedToday,
      quotaResetAt: cfg.row.quotaResetAt,
    };

    // Ambil lebih banyak kandidat dari batch, karena sebagian akan dilewati oleh kebijakan.
    const candidates = await prisma.clipSubmission.findMany({
      where: { status: "APPROVED", campaign: { status: "ACTIVE" } },
      orderBy: [{ lastScrapedAt: "asc" }, { createdAt: "asc" }],
      take: batchSize * 4,
      include: {
        campaign: { include: { platformRates: true } },
      },
    });

    const quotaStop = { hit: false };

    for (const sub of candidates) {
      if (summary.attempted >= batchSize || quotaStop.hit) break;

      const platform = sub.platform as Platform;
      const campaign = sub.campaign;

      // Cutoff TIME_LIMIT: cek dulu, tanpa memanggil API sama sekali.
      if (
        campaign.cutoffMode === "TIME_LIMIT" &&
        campaign.cutoffDays &&
        sub.publishedAt &&
        now.getTime() > sub.publishedAt.getTime() + campaign.cutoffDays * 24 * 60 * 60 * 1000
      ) {
        await prisma.clipSubmission.update({
          where: { id: sub.id },
          data: { status: "CUTOFF_REACHED" },
        });
        summary.cutoffMarked += 1;
        continue;
      }

      const decision = decideScrape({
        platform,
        config: policy,
        overrides: cfg.overrides,
        submission: { status: sub.status, lastScrapedAt: sub.lastScrapedAt },
        campaignStatus: campaign.status,
        cutoffReached: false,
        triggeredByAdmin: options.triggeredByAdmin,
        now,
      });

      if (!decision.allowed) {
        summary.skipped[decision.reason] = (summary.skipped[decision.reason] ?? 0) + 1;
        if (decision.reason === "QUOTA_EXHAUSTED") quotaStop.hit = true;
        continue;
      }

      const rate = campaign.platformRates.find((r) => r.platform === platform && r.isEnabled);
      if (!rate) {
        summary.skipped.NO_RATE = (summary.skipped.NO_RATE ?? 0) + 1;
        continue;
      }

      // Adapter dicek SEBELUM kuota dipotong. Platform tanpa provider tidak memakan kuota.
      let adapter;
      try {
        adapter = getScraperAdapter(platform);
      } catch {
        summary.skipped.NOT_CONFIGURED = (summary.skipped.NOT_CONFIGURED ?? 0) + 1;
        continue;
      }

      // Kuota dipotong sebelum panggilan API (konservatif: gagal pun tetap dihitung).
      const used = getEffectiveQuotaUsed(policy, now) + 1;
      policy.quotaUsedToday = used;
      policy.quotaResetAt = now;
      await prisma.platformConfig.update({
        where: { id: "default" },
        data: { quotaUsedToday: used, quotaResetAt: now },
      });

      summary.attempted += 1;

      try {
        const reading = await adapter.fetchViews(sub.videoPlatformId);
        await applyViewUpdate({
          submissionId: sub.id,
          latestViews: reading.views,
          source: "AUTO_SCRAPER",
          now,
        });
        await prisma.scrapeLog.create({
          data: { kind: "VIEW_SYNC", platform, targetId: sub.id, success: true, quotaCost: 1 },
        });
        summary.scraped += 1;
      } catch (err) {
        summary.failed += 1;
        const message = err instanceof ScraperError ? `${err.code}: ${err.message}` : "UNEXPECTED_ERROR";
        // Tandai lastScrapedAt agar submission ini berputar ke belakang antrian, bukan diulang terus.
        await prisma.clipSubmission.update({ where: { id: sub.id }, data: { lastScrapedAt: now } });
        await prisma.scrapeLog.create({
          data: { kind: "VIEW_SYNC", platform, targetId: sub.id, success: false, quotaCost: 1, errorMessage: message.slice(0, 1000) },
        });
        if (err instanceof ScraperError && err.code === "RATE_LIMITED") quotaStop.hit = true;
      }
    }

    summary.quotaUsedToday = getEffectiveQuotaUsed(policy, now);
    summary.quotaLimit = policy.dailyScrapeQuota;
    summary.finishedAt = new Date().toISOString();
    return summary;
  } finally {
    running = false;
  }
}

export type ViewUpdateInput = {
  submissionId: string;
  latestViews: number;
  source: SnapshotSource;
  now?: Date;
};

/**
 * Terapkan satu pembacaan views ke submission. Seluruh perubahan dilakukan dalam satu transaksi:
 * snapshot, ledger, submission, dan budget kampanye. Baris dikunci dengan FOR UPDATE agar dua
 * proses tidak membayar views yang sama dua kali.
 */
export async function applyViewUpdate(input: ViewUpdateInput) {
  const now = input.now ?? new Date();

  return prisma.$transaction(async (tx) => {
    const sub = await tx.clipSubmission.findUnique({ where: { id: input.submissionId }, select: { id: true, campaignId: true } });
    if (!sub) throw new Error("Submission tidak ditemukan");

    // Kunci baris kampanye dulu (urutan tetap: campaign lalu submission untuk menghindari deadlock).
    await tx.$queryRaw`SELECT id FROM Campaign WHERE id = ${sub.campaignId} FOR UPDATE`;
    await tx.$queryRaw`SELECT id FROM ClipSubmission WHERE id = ${input.submissionId} FOR UPDATE`;

    const submission = await tx.clipSubmission.findUniqueOrThrow({
      where: { id: input.submissionId },
      include: { campaign: true },
    });

    if (submission.status !== "APPROVED") {
      throw new Error("Views hanya bisa dicatat untuk submission yang sudah disetujui");
    }

    const campaign = submission.campaign;
    const platform = submission.platform as Platform;
    const rate = await tx.campaignPlatformRate.findUnique({
      where: { campaignId_platform: { campaignId: campaign.id, platform } },
    });
    if (!rate || !rate.isEnabled) throw new Error("Platform tidak aktif untuk kampanye ini");

    if (input.source === "ADMIN_MANUAL" && input.latestViews < submission.currentViews) {
      throw new Error(`Views baru (${input.latestViews}) lebih kecil dari views tercatat (${submission.currentViews})`);
    }

    const latestViews = Math.max(0, Math.floor(input.latestViews));
    const cpm = Number(rate.cpmRate);
    const paidViews = submission.paidViews;
    const campaignActive = campaign.status === "ACTIVE";

    const billable = computeBillableDelta({
      latestViews,
      paidViews,
      minViewsThreshold: campaign.minViewsThreshold,
    });
    const raw = computeRawEarnings(billable, cpm);

    const capped = campaignActive
      ? applyEarningCaps({
          rawEarnings: raw,
          earnedSoFar: Number(submission.totalEarned),
          maxEarnPerVideo: campaign.maxEarnPerVideo === null ? null : Number(campaign.maxEarnPerVideo),
          campaignTotalBudget: Number(campaign.totalBudget),
          campaignUsedBudget: Number(campaign.usedBudget),
        })
      : 0;

    // Jika cap memotong pendapatan, hanya views yang setara dengan uang yang dibayar yang dianggap terpakai.
    // Sisanya tetap "belum dibayar" dan bisa muncul lagi kalau budget ditambah.
    let paidDelta = 0;
    if (campaignActive) {
      if (capped >= raw) paidDelta = billable;
      else if (cpm > 0) paidDelta = Math.min(billable, Math.floor((capped * VIEWS_PER_CPM_UNIT) / cpm));
      else paidDelta = billable;
    }

    await tx.viewSnapshot.create({
      data: {
        submissionId: submission.id,
        recordedViews: latestViews,
        deltaViews: paidDelta,
        calculatedEarnings: capped,
        cpmApplied: cpm,
        source: input.source,
      },
    });

    if (capped > 0) {
      await tx.walletLedger.create({
        data: {
          userId: submission.clipperId,
          type: "EARNING_CREDIT",
          amount: capped,
          referenceId: submission.id,
          description: `Views +${paidDelta.toLocaleString("id-ID")} @ ${cpm}/1.000`,
        },
      });
    }

    const newTotalEarned = roundMoney(Number(submission.totalEarned) + capped);
    await tx.clipSubmission.update({
      where: { id: submission.id },
      data: {
        currentViews: latestViews,
        paidViews: paidViews + paidDelta,
        totalEarned: newTotalEarned,
        lastScrapedAt: input.source === "AUTO_SCRAPER" ? now : submission.lastScrapedAt,
      },
    });

    let budgetPauseTriggered = false;
    if (capped > 0) {
      const newUsed = roundMoney(Number(campaign.usedBudget) + capped);
      // Auto-pause saat terpakai >= 95% budget (lihat BUDGET_AUTO_PAUSE_RATIO di constants).
      budgetPauseTriggered =
        campaignActive && shouldPauseForBudget({ totalBudget: Number(campaign.totalBudget), usedBudget: newUsed });

      await tx.campaign.update({
        where: { id: campaign.id },
        data: {
          usedBudget: newUsed,
          ...(budgetPauseTriggered ? { status: "PAUSED_BUDGET" } : {}),
        },
      });
    }

    return {
      latestViews,
      billable,
      paidDelta,
      earnings: capped,
      budgetPauseTriggered,
      budgetPauseRatio: BUDGET_AUTO_PAUSE_RATIO,
    };
  });
}
