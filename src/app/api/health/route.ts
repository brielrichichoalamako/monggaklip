import { access, constants, mkdir } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getMediaRoot } from "@/lib/env";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Healthcheck operasional Hostinger.
 * Memverifikasi konektivitas MySQL dan kesiapan direktori MEDIA_ROOT tanpa mengekspos path/rahasia.
 */
export async function GET() {
  const checks: { db: "ok" | "error"; media: "ok" | "error" } = {
    db: "error",
    media: "error",
  };

  try {
    await prisma.$queryRaw`SELECT 1`;
    checks.db = "ok";
  } catch (err) {
    console.error("[health] db check failed:", err);
  }

  try {
    const root = path.resolve(getMediaRoot());
    await mkdir(root, { recursive: true });
    await access(root, constants.R_OK | constants.W_OK);
    checks.media = "ok";
  } catch (err) {
    console.error("[health] media check failed:", err);
  }

  const ok = checks.db === "ok" && checks.media === "ok";
  return NextResponse.json(
    {
      ok,
      checks,
      timestamp: new Date().toISOString(),
    },
    { status: ok ? 200 : 503 },
  );
}
