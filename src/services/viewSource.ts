import "server-only";
import { prisma } from "@/lib/prisma";
import { PLATFORMS, type ManualViewsReason, type Platform } from "@/lib/constants";
import { effectiveSyncMode } from "@/lib/scrapePolicy";
import { getPlatformConfig } from "@/services/platformConfig";
import { isPlatformScrapable } from "@/services/scraper";

/**
 * Kapan admin perlu mengisi views sendiri? Hanya bila pengecekan otomatis tidak bisa jalan untuk video itu:
 * mode manual, platform dimatikan, kunci belum diisi, atau pengecekan terakhir gagal.
 * Target harian (dailyScrapeQuota) hanya informasi dan tidak menghentikan pengecekan otomatis.
 */
export async function manualViewsReasonFor(
  items: Array<{ id: string; platform: string }>,
): Promise<Map<string, ManualViewsReason>> {
  const result = new Map<string, ManualViewsReason>();
  if (items.length === 0) return result;

  const cfg = await getPlatformConfig();

  const platformReason = new Map<Platform, ManualViewsReason | null>();
  for (const p of PLATFORMS) {
    if (cfg.overrides[p]?.enabled === false) platformReason.set(p, "PLATFORM_DISABLED");
    else if (effectiveSyncMode(p, cfg.viewSyncMode, cfg.overrides) === "MANUAL") platformReason.set(p, "MANUAL_MODE");
    else if (!(await isPlatformScrapable(p))) platformReason.set(p, "NOT_CONFIGURED");
    else platformReason.set(p, null);
  }

  // Pengecekan terakhir per video (hanya yang benar-benar memanggil penyedia dan gagal).
  const logs = await prisma.scrapeLog.findMany({
    where: { kind: "VIEW_SYNC", targetId: { in: items.map((i) => i.id) } },
    orderBy: { createdAt: "desc" },
    select: { targetId: true, success: true, quotaCost: true },
    take: items.length * 5,
  });
  const latest = new Map<string, { success: boolean; quotaCost: number }>();
  for (const l of logs) if (l.targetId && !latest.has(l.targetId)) latest.set(l.targetId, l);

  for (const item of items) {
    const reason = platformReason.get(item.platform as Platform) ?? null;
    if (reason) {
      result.set(item.id, reason);
      continue;
    }
    const last = latest.get(item.id);
    if (last && !last.success && last.quotaCost > 0) result.set(item.id, "LAST_FAILED");
  }
  return result;
}
