import "server-only";
import { prisma } from "@/lib/prisma";
import { SYNC_BATCH_SIZE, type Platform } from "@/lib/constants";
import { formatIDR } from "@/lib/finance";
import { decideScrape, getEffectiveQuotaUsed, type PolicyConfig } from "@/lib/scrapePolicy";
import { getPlatformConfig } from "@/services/platformConfig";
import { getScraperAdapter, isPlatformScrapable, ScraperError } from "@/services/scraper";
import { recordScrapedReading } from "@/services/viewReadings";
import { applyViewUpdate } from "@/services/viewUpdate";

/**
 * Mesin sinkronisasi views. Memanggil scraper lalu menyerahkan hasilnya ke antrean persetujuan
 * (services/viewReadings.ts). Mesin ini tidak pernah mengubah saldo, ledger, atau budget sendiri:
 * uang baru bergerak setelah admin menyetujui, lewat services/viewUpdate.ts.
 * Dipanggil dari cron dan tombol admin.
 */

export type SyncSummary = {
  startedAt: string;
  finishedAt: string;
  attempted: number;
  scraped: number;
  /** Hasil scraper yang wajar dan langsung dicatat. */
  applied: number;
  appliedEarnings: number;
  /** Hasil scraper yang janggal dan menunggu tinjauan admin. */
  queued: number;
  queuedEarnings: number;
  cutoffMarked: number;
  failed: number;
  skipped: Record<string, number>;
  quotaUsedToday: number;
  quotaLimit: number;
};

// Kunci sederhana di dalam proses: mencegah cron dan tombol admin jalan bersamaan.
let running = false;

/** Berhenti mulai scrape baru mendekati batas ini, supaya cron Hostinger tetap di bawah 120 detik. */
const SYNC_BUDGET_MS = 100_000;
const MIN_REMAINING_MS = 50_000;

/** Kuota dipotong sebelum panggilan API (konservatif: gagal pun tetap dihitung). */
async function spendQuota(policy: PolicyConfig, now: Date): Promise<void> {
  const used = getEffectiveQuotaUsed(policy, now) + 1;
  policy.quotaUsedToday = used;
  policy.quotaResetAt = now;
  await prisma.platformConfig.update({
    where: { id: "default" },
    data: { quotaUsedToday: used, quotaResetAt: now },
  });
}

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
    applied: 0,
    appliedEarnings: 0,
    queued: 0,
    queuedEarnings: 0,
    cutoffMarked: 0,
    failed: 0,
    skipped: {},
    quotaUsedToday: 0,
    quotaLimit: 0,
  };

  try {
    // Kampanye yang melewati tanggal berakhir ditutup beserta setoran aktifnya sebelum antrian diambil.
    const expiredCampaigns = await prisma.campaign.findMany({
      where: { status: "ACTIVE", endDate: { lte: now } },
      select: { id: true },
    });
    if (expiredCampaigns.length > 0) {
      const expiredIds = expiredCampaigns.map((c) => c.id);
      const [, cutRes] = await prisma.$transaction([
        prisma.campaign.updateMany({
          where: { id: { in: expiredIds }, status: "ACTIVE" },
          data: { status: "COMPLETED" },
        }),
        prisma.clipSubmission.updateMany({
          where: { campaignId: { in: expiredIds }, status: "APPROVED" },
          data: { status: "CUTOFF_REACHED" },
        }),
      ]);
      summary.cutoffMarked += cutRes.count;
    }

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

    // Video yang hasilnya masih menunggu persetujuan atau ditahan tidak di-scrape lagi: hemat kuota dan biaya API.
    const awaiting = await prisma.viewReading.findMany({
      where: { status: { in: ["PENDING", "HELD"] }, submissionId: { in: candidates.map((c) => c.id) } },
      select: { submissionId: true },
    });
    const awaitingIds = new Set(awaiting.map((r) => r.submissionId));

    const quotaStop = { hit: false };
    const budgetEndsAt = now.getTime() + SYNC_BUDGET_MS;
    const scrapable = new Map<Platform, boolean>();

    for (const sub of candidates) {
      if (summary.attempted >= batchSize || quotaStop.hit) break;
      if (budgetEndsAt - Date.now() < MIN_REMAINING_MS) break;

      const platform = sub.platform as Platform;
      const campaign = sub.campaign;

      // Masa hitung views: otomatis sampai tanggal berakhir kampanye, atau sampai hari cutoff lama.
      const endedByDate = campaign.endDate != null && now.getTime() > campaign.endDate.getTime();
      const endedByDays =
        campaign.cutoffMode === "TIME_LIMIT" &&
        campaign.cutoffDays &&
        sub.publishedAt &&
        now.getTime() > sub.publishedAt.getTime() + campaign.cutoffDays * 24 * 60 * 60 * 1000;
      if (endedByDate || endedByDays) {
        await prisma.clipSubmission.update({
          where: { id: sub.id },
          data: { status: "CUTOFF_REACHED" },
        });
        summary.cutoffMarked += 1;
        continue;
      }

      if (awaitingIds.has(sub.id)) {
        summary.skipped.PENDING_APPROVAL = (summary.skipped.PENDING_APPROVAL ?? 0) + 1;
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

      // Kredensial dicek SEBELUM kuota dipotong. Platform tanpa token tidak memakan kuota.
      if (!scrapable.has(platform)) scrapable.set(platform, await isPlatformScrapable(platform));
      if (!scrapable.get(platform)) {
        summary.skipped.NOT_CONFIGURED = (summary.skipped.NOT_CONFIGURED ?? 0) + 1;
        continue;
      }

      let adapter;
      try {
        adapter = getScraperAdapter(platform);
      } catch {
        summary.skipped.NOT_CONFIGURED = (summary.skipped.NOT_CONFIGURED ?? 0) + 1;
        continue;
      }

      await spendQuota(policy, now);

      summary.attempted += 1;

      try {
        const reading = await adapter.fetchViews({
          videoPlatformId: sub.videoPlatformId,
          videoUrl: sub.videoUrl,
        });
        const outcome = await recordScrapedReading(sub.id, reading.views);

        // Tandai lastScrapedAt agar submission ini berputar ke belakang antrian.
        await prisma.clipSubmission.update({ where: { id: sub.id }, data: { lastScrapedAt: now } });

        let note: string | undefined;
        if (outcome.kind === "QUEUED") {
          summary.queued += 1;
          summary.queuedEarnings += outcome.earnings;
          note = `QUEUED: ${reading.views} views, menunggu persetujuan admin (perkiraan ${formatIDR(outcome.earnings)})`;
        } else if (outcome.kind === "APPLIED") {
          summary.applied += 1;
          summary.appliedEarnings += outcome.earnings ?? 0;
          note = `APPLIED: ${reading.views} views, langsung dicatat${outcome.earnings ? ` (+${formatIDR(outcome.earnings)})` : ""}`;
        } else if (outcome.kind === "UNCHANGED") {
          note = `UNCHANGED: ${outcome.note ?? "Views belum berubah dari catatan terakhir"}`;
        }
        await prisma.scrapeLog.create({
          data: { kind: "VIEW_SYNC", platform, targetId: sub.id, success: true, quotaCost: 1, errorMessage: note?.slice(0, 1000) ?? null },
        });
        summary.scraped += 1;
      } catch (err) {
        summary.failed += 1;
        const message =
          err instanceof ScraperError
            ? `${err.code}: ${err.message}`
            : `UNEXPECTED_ERROR: ${err instanceof Error ? err.message : "kesalahan tidak dikenal"}`;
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

export type SubmitCheckResult =
  | { checked: true; views: number }
  | { checked: false; reason: string };

/**
 * Cek awal saat clipper menyetor video. Jika admin memakai sinkronisasi otomatis (bukan "Manual saja"),
 * scraper langsung dijalankan sekali supaya admin melihat views dan keabsahan video saat mereview.
 *
 * Hasilnya hanya disimpan di previewViews. Tidak menyentuh currentViews, saldo, ledger, atau budget,
 * jadi tidak ada uang yang bergerak sebelum admin menyetujui. Tidak pernah melempar error:
 * kegagalan hanya dicatat di log scraper, dan setoran tetap menunggu review seperti biasa.
 */
export async function checkSubmissionOnSubmit(submissionId: string): Promise<SubmitCheckResult> {
  const now = new Date();
  const skip = (reason: string): SubmitCheckResult => ({ checked: false, reason });

  try {
    const sub = await prisma.clipSubmission.findUnique({
      where: { id: submissionId },
      include: { campaign: { select: { status: true } } },
    });
    if (!sub) return skip("NOT_FOUND");

    const platform = sub.platform as Platform;
    const cfg = await getPlatformConfig();
    const policy: PolicyConfig = {
      viewSyncMode: cfg.viewSyncMode,
      dailyScrapeQuota: cfg.row.dailyScrapeQuota,
      scrapeIntervalHours: cfg.row.scrapeIntervalHours,
      quotaUsedToday: cfg.row.quotaUsedToday,
      quotaResetAt: cfg.row.quotaResetAt,
    };

    const decision = decideScrape({
      platform,
      config: policy,
      overrides: cfg.overrides,
      submission: { status: sub.status, lastScrapedAt: sub.lastScrapedAt },
      campaignStatus: sub.campaign.status,
      cutoffReached: false,
      triggeredByAdmin: false,
      initialCheck: true,
      now,
    });
    if (!decision.allowed) return skip(decision.reason);

    // Kredensial dicek sebelum kuota dipotong, sama seperti sinkronisasi terjadwal.
    if (!(await isPlatformScrapable(platform))) return skip("NOT_CONFIGURED");

    let adapter;
    try {
      adapter = getScraperAdapter(platform);
    } catch {
      return skip("NOT_CONFIGURED");
    }

    await spendQuota(policy, now);

    try {
      const reading = await adapter.fetchViews({ videoPlatformId: sub.videoPlatformId, videoUrl: sub.videoUrl });
      const views = Math.max(0, Math.floor(reading.views));
      await prisma.clipSubmission.update({
        where: { id: sub.id },
        data: { previewViews: views, previewCheckedAt: now },
      });
      await prisma.scrapeLog.create({
        data: {
          kind: "VIEW_SYNC",
          platform,
          targetId: sub.id,
          success: true,
          quotaCost: 1,
          errorMessage: `SUBMIT_CHECK: ${views} views saat disetor (belum dibayar, menunggu review admin)`,
        },
      });
      return { checked: true, views };
    } catch (err) {
      const message =
        err instanceof ScraperError
          ? `${err.code}: ${err.message}`
          : `UNEXPECTED_ERROR: ${err instanceof Error ? err.message : "kesalahan tidak dikenal"}`;
      await prisma.clipSubmission.update({ where: { id: sub.id }, data: { previewCheckedAt: now } });
      await prisma.scrapeLog.create({
        data: { kind: "VIEW_SYNC", platform, targetId: sub.id, success: false, quotaCost: 1, errorMessage: message.slice(0, 1000) },
      });
      return skip(err instanceof ScraperError ? err.code : "UNEXPECTED_ERROR");
    }
  } catch (err) {
    console.error("[submit-check] gagal", err);
    return skip("UNEXPECTED_ERROR");
  }
}

/** Cek saat disetor yang masih segar dipakai langsung saat setoran disetujui, tanpa scrape ulang. */
const FRESH_PREVIEW_MS = 30 * 60 * 1000;

export type ApproveSettleResult = { applied: boolean; views: number; earnings: number };

/**
 * Dipanggil setelah admin menyetujui setoran: satu keputusan, satu langkah. Views yang terbaca saat disetor
 * (yang tampil di halaman Review setoran) langsung dicatat, jadi admin tidak perlu memverifikasi ulang di
 * Verifikasi views. Jika cek saat disetor belum ada atau sudah lama, views diambil ulang di latar belakang.
 * Tidak pernah melempar error: kegagalan dicatat dan cron mengambil alih.
 */
export async function settleViewsOnApprove(submissionId: string): Promise<ApproveSettleResult> {
  const none: ApproveSettleResult = { applied: false, views: 0, earnings: 0 };
  try {
    const sub = await prisma.clipSubmission.findUnique({
      where: { id: submissionId },
      select: { status: true, currentViews: true, previewViews: true, previewCheckedAt: true, platform: true },
    });
    if (!sub || sub.status !== "APPROVED") return none;

    const preview = sub.previewViews ?? 0;
    const fresh = sub.previewCheckedAt ? Date.now() - sub.previewCheckedAt.getTime() < FRESH_PREVIEW_MS : false;

    let result = none;
    if (preview > sub.currentViews) {
      const res = await applyViewUpdate({
        submissionId,
        latestViews: preview,
        source: "AUTO_SCRAPER",
        observedAt: sub.previewCheckedAt ?? undefined,
      });
      result = { applied: true, views: preview, earnings: res.earnings };
      await prisma.scrapeLog.create({
        data: {
          kind: "VIEW_SYNC",
          platform: sub.platform,
          targetId: submissionId,
          success: true,
          quotaCost: 0,
          errorMessage: `APPLIED: ${preview} views saat disetor, dicatat bersamaan dengan persetujuan${res.earnings > 0 ? ` (+${formatIDR(res.earnings)})` : ""}`,
        },
      });
    }

    if (!fresh) void scrapeOnApprove(submissionId);
    return result;
  } catch (err) {
    console.error("[approve-settle] gagal", err);
    void scrapeOnApprove(submissionId);
    return none;
  }
}

export type ApproveScrapeResult =
  | { scraped: true; outcome: "APPLIED" | "QUEUED" | "UNCHANGED"; views: number }
  | { scraped: false; reason: string };

/**
 * Dipanggil setelah admin menyetujui setoran. Langsung mengambil views sekali (tanpa menunggu cron), supaya
 * pembacaannya langsung masuk ke antrean "Verifikasi views" atau dicatat jika nilainya nol.
 * Kebijakan sinkronisasi tetap berlaku (mode MANUAL tidak mengambil otomatis, kuota dan kredensial dicek),
 * hanya jeda interval yang dilewati. Tidak pernah melempar error: kegagalan dicatat di log scraper.
 */
export async function scrapeOnApprove(submissionId: string): Promise<ApproveScrapeResult> {
  const now = new Date();
  // Setiap alasan dilewati dicatat di log, supaya admin bisa melihat kenapa views belum dihitung.
  let logPlatform: Platform | null = null;
  const skip = async (reason: string): Promise<ApproveScrapeResult> => {
    if (logPlatform) {
      await prisma.scrapeLog
        .create({
          data: {
            kind: "VIEW_SYNC",
            platform: logPlatform,
            targetId: submissionId,
            success: false,
            quotaCost: 0,
            errorMessage: `APPROVE_CHECK DILEWATI: ${reason}`,
          },
        })
        .catch(() => undefined);
    }
    return { scraped: false, reason };
  };

  try {
    const sub = await prisma.clipSubmission.findUnique({
      where: { id: submissionId },
      include: { campaign: { include: { platformRates: true } } },
    });
    if (!sub) return await skip("NOT_FOUND");

    const platform = sub.platform as Platform;
    logPlatform = platform;
    const cfg = await getPlatformConfig();
    const policy: PolicyConfig = {
      viewSyncMode: cfg.viewSyncMode,
      dailyScrapeQuota: cfg.row.dailyScrapeQuota,
      scrapeIntervalHours: cfg.row.scrapeIntervalHours,
      quotaUsedToday: cfg.row.quotaUsedToday,
      quotaResetAt: cfg.row.quotaResetAt,
    };

    const decision = decideScrape({
      platform,
      config: policy,
      overrides: cfg.overrides,
      submission: { status: sub.status, lastScrapedAt: sub.lastScrapedAt },
      campaignStatus: sub.campaign.status,
      cutoffReached: false,
      triggeredByAdmin: true,
      now,
    });
    if (!decision.allowed) return await skip(decision.reason);

    const rate = sub.campaign.platformRates.find((r) => r.platform === platform && r.isEnabled);
    if (!rate) return await skip("NO_RATE");

    const awaiting = await prisma.viewReading.findFirst({
      where: { submissionId, status: { in: ["PENDING", "HELD"] } },
      select: { id: true },
    });
    if (awaiting) return await skip("PENDING_APPROVAL");

    if (!(await isPlatformScrapable(platform))) return await skip("NOT_CONFIGURED");

    let adapter;
    try {
      adapter = getScraperAdapter(platform);
    } catch {
      return await skip("NOT_CONFIGURED");
    }

    await spendQuota(policy, now);

    try {
      const reading = await adapter.fetchViews({ videoPlatformId: sub.videoPlatformId, videoUrl: sub.videoUrl });
      const outcome = await recordScrapedReading(sub.id, reading.views);
      await prisma.clipSubmission.update({ where: { id: sub.id }, data: { lastScrapedAt: now } });

      const note =
        outcome.kind === "QUEUED"
          ? `APPROVE_CHECK: ${reading.views} views, perlu ditinjau di Verifikasi views (perkiraan ${formatIDR(outcome.earnings)})`
          : outcome.kind === "UNCHANGED"
            ? `APPROVE_CHECK: ${outcome.note ?? "views belum berubah dari catatan terakhir"}`
            : `APPROVE_CHECK: ${reading.views} views, dicatat`;
      await prisma.scrapeLog.create({
        data: { kind: "VIEW_SYNC", platform, targetId: sub.id, success: true, quotaCost: 1, errorMessage: note.slice(0, 1000) },
      });
      return { scraped: true, outcome: outcome.kind, views: reading.views };
    } catch (err) {
      const message =
        err instanceof ScraperError
          ? `${err.code}: ${err.message}`
          : `UNEXPECTED_ERROR: ${err instanceof Error ? err.message : "kesalahan tidak dikenal"}`;
      await prisma.scrapeLog.create({
        data: { kind: "VIEW_SYNC", platform, targetId: sub.id, success: false, quotaCost: 1, errorMessage: `APPROVE_CHECK ${message}`.slice(0, 1000) },
      });
      // Jangan panggil skip() lagi agar tidak menimpa log gagal (quotaCost: 1) dengan log quotaCost: 0
      // yang membuat tombol input views manual (LAST_FAILED) tersembunyi.
      return { scraped: false, reason: err instanceof ScraperError ? err.code : "UNEXPECTED_ERROR" };
    }
  } catch (err) {
    console.error("[approve-check] gagal", err);
    return await skip("UNEXPECTED_ERROR");
  }
}
