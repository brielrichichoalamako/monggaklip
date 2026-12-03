import "server-only";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ServiceError } from "@/lib/errors";
import { shouldPauseForBudget } from "@/lib/finance";
import { paginate, type Paginated } from "@/lib/pagination";
import { assertValidObjectKey, deleteMedia, MediaValidationError } from "@/lib/storage/media";
import {
  CAMPAIGN_STATUSES,
  PAID_SUBMISSION_STATUSES,
  PLATFORMS,
  type CampaignStatus,
  type CutoffMode,
  type Platform,
  type SettlementMode,
} from "@/lib/constants";
import { campaignSchema, type CampaignDraftInput, type CampaignInput } from "@/lib/validations/campaign";

const campaignInclude = { platformRates: true } satisfies Prisma.CampaignInclude;
type CampaignWithRates = Prisma.CampaignGetPayload<{ include: typeof campaignInclude }>;

export type CampaignRateView = { platform: Platform; cpmRate: number; isEnabled: boolean };

export type CampaignView = {
  id: string;
  title: string;
  description: string;
  youtubeSourceUrl: string | null;
  appUrl: string | null;
  materialsUrl: string | null;
  thumbnailKey: string | null;
  totalBudget: number;
  usedBudget: number;
  remainingBudget: number;
  /** 0..1, porsi budget yang sudah terpakai. */
  budgetRatio: number;
  minViewsThreshold: number;
  maxEarnPerVideo: number | null;
  /** Batas views yang dibayar per video. null = tanpa batas. */
  maxViewsPerVideo: number | null;
  cutoffMode: CutoffMode;
  cutoffDays: number | null;
  endDate: Date | null;
  status: CampaignStatus;
  settlementMode: SettlementMode;
  createdAt: Date;
  updatedAt: Date;
  rates: CampaignRateView[];
};

function asStatus(value: string): CampaignStatus {
  return (CAMPAIGN_STATUSES as readonly string[]).includes(value) ? (value as CampaignStatus) : "PAUSED_MANUAL";
}

export function toCampaignView(c: CampaignWithRates): CampaignView {
  const total = Number(c.totalBudget);
  const used = Number(c.usedBudget);
  const rates = PLATFORMS.flatMap((p) => {
    const r = c.platformRates.find((x) => x.platform === p);
    return r ? [{ platform: p, cpmRate: Number(r.cpmRate), isEnabled: r.isEnabled }] : [];
  });
  return {
    id: c.id,
    title: c.title,
    description: c.description,
    youtubeSourceUrl: c.youtubeSourceUrl,
    appUrl: c.appUrl,
    materialsUrl: c.materialsUrl,
    thumbnailKey: c.thumbnailKey,
    totalBudget: total,
    usedBudget: used,
    remainingBudget: Math.max(0, total - used),
    budgetRatio: total > 0 ? Math.min(1, used / total) : 0,
    minViewsThreshold: c.minViewsThreshold,
    maxEarnPerVideo: c.maxEarnPerVideo === null ? null : Number(c.maxEarnPerVideo),
    maxViewsPerVideo: c.maxViewsPerVideo,
    cutoffMode: c.cutoffMode === "TIME_LIMIT" ? "TIME_LIMIT" : "BUDGET_EXHAUSTED",
    cutoffDays: c.cutoffDays,
    endDate: c.endDate,
    status: asStatus(c.status),
    settlementMode: "MONTHLY",
    createdAt: c.createdAt,
    updatedAt: c.updatedAt,
    rates,
  };
}

function checkThumbnailKey(key: string | null | undefined): string | null {
  if (!key) return null;
  try {
    assertValidObjectKey(key);
  } catch (err) {
    if (err instanceof MediaValidationError) throw new ServiceError("Thumbnail tidak valid. Unggah ulang gambarnya.");
    throw err;
  }
  if (!key.startsWith("campaigns/")) throw new ServiceError("Thumbnail tidak valid. Unggah ulang gambarnya.");
  return key;
}

function uniqueRates(input: Pick<CampaignDraftInput, "platformRates">) {
  const seen = new Set<string>();
  for (const r of input.platformRates) {
    if (seen.has(r.platform)) throw new ServiceError("Tarif platform ganda. Setiap platform hanya boleh sekali.");
    seen.add(r.platform);
  }
  return input.platformRates;
}

function baseData(input: CampaignInput | CampaignDraftInput) {
  return {
    title: input.title,
    description: input.description,
    youtubeSourceUrl: input.youtubeSourceUrl ?? null,
    appUrl: input.appUrl ?? null,
    materialsUrl: input.materialsUrl ?? null,
    thumbnailKey: checkThumbnailKey(input.thumbnailKey),
    totalBudget: input.totalBudget,
    minViewsThreshold: input.minViewsThreshold,
    maxEarnPerVideo: input.maxEarnPerVideo ?? null,
    maxViewsPerVideo: input.maxViewsPerVideo ?? null,
    cutoffMode: input.cutoffMode,
    cutoffDays: input.cutoffMode === "TIME_LIMIT" ? (input.cutoffDays ?? null) : null,
    endDate: input.endDate ?? null,
    settlementMode: input.settlementMode,
  };
}

/** Cara pembayaran terkunci setelah kampanye punya pendapatan tercatat, supaya catatan keuangannya tidak tercampur. */
export async function hasRecordedEarnings(campaignId: string, tx: Prisma.TransactionClient = prisma): Promise<boolean> {
  const found = await tx.viewSnapshot.findFirst({
    where: { calculatedEarnings: { gt: 0 }, submission: { campaignId } },
    select: { id: true },
  });
  return Boolean(found);
}

export async function createCampaign(
  input: CampaignInput | CampaignDraftInput,
  mode: "DRAFT" | "ACTIVE" = "ACTIVE",
): Promise<CampaignView> {
  const rates = uniqueRates(input);
  if (mode === "ACTIVE" && input.endDate && input.endDate.getTime() <= Date.now()) {
    throw new ServiceError("Tanggal berakhir harus di masa depan");
  }
  const created = await prisma.campaign.create({
    data: {
      ...baseData(input),
      status: mode,
      platformRates: {
        create: rates.map((r) => ({ platform: r.platform, cpmRate: r.cpmRate, isEnabled: r.isEnabled })),
      },
    },
    include: campaignInclude,
  });
  return toCampaignView(created);
}

export async function updateCampaign(
  id: string,
  input: CampaignInput | CampaignDraftInput,
  opts: { targetStatus?: "DRAFT" | "ACTIVE" } = {},
): Promise<CampaignView> {
  const rates = uniqueRates(input);
  const data = baseData(input);
  const includedPlatforms = new Set(rates.map((r) => r.platform));

  const { view, oldThumbnail } = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM Campaign WHERE id = ${id} FOR UPDATE`;
    const current = await tx.campaign.findUnique({ where: { id } });
    if (!current) throw new ServiceError("Kampanye tidak ditemukan", 404);
    if (opts.targetStatus === "DRAFT" && current.status !== "DRAFT") {
      throw new ServiceError("Kampanye yang sudah dipublikasikan tidak bisa dikembalikan ke draft");
    }
    const publishingDraft = current.status === "DRAFT" && opts.targetStatus === "ACTIVE";
    if (publishingDraft && input.endDate && input.endDate.getTime() <= Date.now()) {
      throw new ServiceError("Tanggal berakhir harus di masa depan");
    }
    if (input.totalBudget < Number(current.usedBudget)) {
      throw new ServiceError("Total budget tidak boleh lebih kecil dari budget yang sudah terpakai");
    }

    await tx.campaign.update({
      where: { id },
      data: {
        ...data,
        ...(publishingDraft ? { status: "ACTIVE" } : {}),
      },
    });
    for (const r of rates) {
      await tx.campaignPlatformRate.upsert({
        where: { campaignId_platform: { campaignId: id, platform: r.platform } },
        update: { cpmRate: r.cpmRate, isEnabled: r.isEnabled },
        create: { campaignId: id, platform: r.platform, cpmRate: r.cpmRate, isEnabled: r.isEnabled },
      });
    }
    const omitted = PLATFORMS.filter((p) => !includedPlatforms.has(p));
    if (omitted.length > 0) {
      await tx.campaignPlatformRate.updateMany({
        where: { campaignId: id, platform: { in: omitted } },
        data: { isEnabled: false },
      });
    }
    const updated = await tx.campaign.findUniqueOrThrow({ where: { id }, include: campaignInclude });
    return {
      view: toCampaignView(updated),
      oldThumbnail: current.thumbnailKey && current.thumbnailKey !== data.thumbnailKey ? current.thumbnailKey : null,
    };
  });

  if (oldThumbnail) await deleteMedia(oldThumbnail).catch(() => undefined);
  return view;
}

/**
 * Hapus kampanye. Hanya boleh jika belum ada setoran sama sekali, karena setoran, views, dan saldo
 * clipper bergantung padanya. Kampanye yang sudah berjalan cukup diselesaikan, bukan dihapus.
 */
export async function deleteCampaign(id: string): Promise<void> {
  const thumbnail = await prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM Campaign WHERE id = ${id} FOR UPDATE`;
    const current = await tx.campaign.findUnique({
      where: { id },
      select: { thumbnailKey: true, _count: { select: { submissions: true } } },
    });
    if (!current) throw new ServiceError("Kampanye tidak ditemukan", 404);
    if (current._count.submissions > 0) {
      throw new ServiceError("Kampanye ini sudah punya setoran, jadi tidak bisa dihapus. Gunakan Selesaikan untuk menutupnya.");
    }
    await tx.campaign.delete({ where: { id } });
    return current.thumbnailKey;
  });
  if (thumbnail) await deleteMedia(thumbnail).catch(() => undefined);
}

/** Admin hanya boleh memilih ACTIVE, PAUSED_MANUAL, atau COMPLETED. PAUSED_BUDGET diatur sistem dan DRAFT tidak bisa dipilih setelah tayang. */
export async function setCampaignStatus(id: string, status: CampaignStatus): Promise<CampaignView> {
  if (status === "PAUSED_BUDGET") throw new ServiceError("Status ini diatur otomatis oleh sistem");
  if (status === "DRAFT") throw new ServiceError("Kampanye yang sudah dibuat tidak bisa diubah ke draft lewat tombol status");

  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM Campaign WHERE id = ${id} FOR UPDATE`;
    const current = await tx.campaign.findUnique({ where: { id }, include: campaignInclude });
    if (!current) throw new ServiceError("Kampanye tidak ditemukan", 404);
    if (current.status === "COMPLETED" && status !== "COMPLETED") {
      throw new ServiceError("Kampanye yang sudah selesai tidak bisa diaktifkan lagi");
    }
    if (current.status === "DRAFT") {
      if (status !== "ACTIVE") {
        throw new ServiceError("Kampanye draft hanya bisa dipublikasikan atau dihapus");
      }
      const parsed = campaignSchema.safeParse({
        title: current.title,
        description: current.description,
        youtubeSourceUrl: current.youtubeSourceUrl,
        appUrl: current.appUrl,
        materialsUrl: current.materialsUrl,
        thumbnailKey: current.thumbnailKey,
        totalBudget: Number(current.totalBudget),
        minViewsThreshold: current.minViewsThreshold,
        maxEarnPerVideo: current.maxEarnPerVideo === null ? undefined : Number(current.maxEarnPerVideo),
        maxViewsPerVideo: current.maxViewsPerVideo ?? undefined,
        cutoffMode: current.cutoffMode,
        settlementMode: current.settlementMode,
        cutoffDays: current.cutoffDays ?? undefined,
        endDate: current.endDate,
        platformRates: current.platformRates.map((r) => ({
          platform: r.platform,
          cpmRate: Number(r.cpmRate),
          isEnabled: r.isEnabled,
        })),
      });
      if (!parsed.success) {
        throw new ServiceError(`Lengkapi kampanye dulu sebelum dipublikasikan: ${parsed.error.issues[0]?.message ?? "data belum lengkap"}`);
      }
    }
    if (status === "ACTIVE") {
      if (shouldPauseForBudget({ totalBudget: Number(current.totalBudget), usedBudget: Number(current.usedBudget) })) {
        throw new ServiceError("Budget hampir habis (95% atau lebih). Tambah total budget dulu sebelum mengaktifkan.");
      }
      if (current.endDate && current.endDate.getTime() <= Date.now()) {
        throw new ServiceError("Tanggal berakhir sudah lewat. Ubah tanggal berakhir dulu.");
      }
    }
    const updated = await tx.campaign.update({ where: { id }, data: { status }, include: campaignInclude });
    return toCampaignView(updated);
  });
}

export async function getCampaign(id: string): Promise<CampaignView | null> {
  const c = await prisma.campaign.findUnique({ where: { id }, include: campaignInclude });
  return c ? toCampaignView(c) : null;
}

/** Kampanye yang bisa diikuti clipper sekarang. */
function openCampaignWhere(now = new Date()): Prisma.CampaignWhereInput {
  return { status: "ACTIVE", OR: [{ endDate: null }, { endDate: { gt: now } }] };
}

export async function listOpenCampaigns(limit = 50): Promise<CampaignView[]> {
  const rows = await prisma.campaign.findMany({
    where: openCampaignWhere(),
    orderBy: { createdAt: "desc" },
    take: limit,
    include: campaignInclude,
  });
  return rows.map(toCampaignView);
}

export async function getOpenCampaign(id: string): Promise<CampaignView | null> {
  const c = await prisma.campaign.findFirst({ where: { id, ...openCampaignWhere() }, include: campaignInclude });
  return c ? toCampaignView(c) : null;
}

export type AdminCampaignRow = CampaignView & { submissionCount: number; pendingCount: number };

export async function listCampaignsAdmin(params: {
  status?: CampaignStatus;
  q?: string;
  page: number;
}): Promise<Paginated<AdminCampaignRow>> {
  const where: Prisma.CampaignWhereInput = {
    ...(params.status ? { status: params.status } : {}),
    ...(params.q ? { title: { contains: params.q } } : {}),
  };
  const total = await prisma.campaign.count({ where });
  const pg = paginate(params.page, total);
  const rows = await prisma.campaign.findMany({
    where,
    orderBy: { createdAt: "desc" },
    skip: pg.skip,
    take: pg.take,
    include: { ...campaignInclude, _count: { select: { submissions: true } } },
  });

  const pending = rows.length
    ? await prisma.clipSubmission.groupBy({
        by: ["campaignId"],
        where: { campaignId: { in: rows.map((r) => r.id) }, status: "PENDING_REVIEW" },
        _count: { _all: true },
      })
    : [];
  const pendingMap = new Map(pending.map((p) => [p.campaignId, p._count._all]));

  return {
    items: rows.map((r) => ({
      ...toCampaignView(r),
      submissionCount: r._count.submissions,
      pendingCount: pendingMap.get(r.id) ?? 0,
    })),
    total,
    page: pg.page,
    pageCount: pg.pageCount,
  };
}

export type CampaignStats = {
  byStatus: Record<string, number>;
  totalViews: number;
  totalEarned: number;
  clipperCount: number;
};

export async function getCampaignStats(id: string): Promise<CampaignStats> {
  const [byStatus, sums, clippers] = await Promise.all([
    prisma.clipSubmission.groupBy({ by: ["status"], where: { campaignId: id }, _count: { _all: true } }),
    prisma.clipSubmission.aggregate({
      where: { campaignId: id, status: { in: [...PAID_SUBMISSION_STATUSES] } },
      _sum: { currentViews: true, totalEarned: true },
    }),
    prisma.clipSubmission.findMany({
      where: { campaignId: id, status: { not: "REJECTED" } },
      distinct: ["clipperId"],
      select: { clipperId: true },
    }),
  ]);
  return {
    byStatus: Object.fromEntries(byStatus.map((s) => [s.status, s._count._all])),
    totalViews: sums._sum.currentViews ?? 0,
    totalEarned: Number(sums._sum.totalEarned ?? 0),
    clipperCount: clippers.length,
  };
}
