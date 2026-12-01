import "server-only";
import { revalidatePath, revalidateTag, unstable_cache } from "next/cache";
import { prisma } from "@/lib/prisma";
import { deleteMedia } from "@/lib/storage/media";
import { DEFAULT_LANDING_CONTENT } from "@/lib/siteContent/defaults";
import { collectImageKeys, resolveLandingContent } from "@/lib/siteContent/resolve";
import { landingContentSchema, type LandingContent } from "@/lib/siteContent/schema";

const CONTENT_KEY = "landing";
export const SITE_CONTENT_TAG = "site-content";

async function readStored(): Promise<unknown> {
  const row = await prisma.siteContent.findUnique({ where: { key: CONTENT_KEY } });
  if (!row) return null;
  try {
    return JSON.parse(row.data) as unknown;
  } catch {
    return null;
  }
}

/**
 * Konten landing + merek untuk halaman publik, auth, dan shell dashboard.
 * Di-cache dan dibuang saat admin menyimpan. Jika database gagal dibaca, pakai default.
 */
export const getLandingContent = unstable_cache(
  async (): Promise<LandingContent> => {
    try {
      return resolveLandingContent(await readStored());
    } catch (err) {
      console.error("[siteContent] gagal membaca, memakai default", err);
      return DEFAULT_LANDING_CONTENT;
    }
  },
  ["landing-content"],
  { tags: [SITE_CONTENT_TAG], revalidate: 300 },
);

/** Versi tanpa cache untuk form admin, supaya selalu menampilkan nilai terbaru. */
export async function getLandingContentForEdit(): Promise<LandingContent> {
  return resolveLandingContent(await readStored());
}

export async function saveLandingContent(input: LandingContent): Promise<void> {
  const next = landingContentSchema.parse(input);
  const previous = resolveLandingContent(await readStored());

  await prisma.siteContent.upsert({
    where: { key: CONTENT_KEY },
    create: { key: CONTENT_KEY, data: JSON.stringify(next) },
    update: { data: JSON.stringify(next) },
  });

  // Hapus file gambar yang tidak dipakai lagi (sudah diganti atau dihapus admin).
  const stillUsed = new Set(collectImageKeys(next));
  await Promise.all(
    collectImageKeys(previous)
      .filter((key) => !stillUsed.has(key))
      .map((key) => deleteMedia(key).catch(() => undefined)),
  );

  revalidateTag(SITE_CONTENT_TAG);
  revalidatePath("/", "layout");
}
