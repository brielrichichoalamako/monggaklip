/**
 * Menjalankan `prisma migrate deploy` secara aman sebelum `next build`.
 * SSOT: setiap deploy dari GitHub ke Hostinger otomatis mengaplikasikan migrasi baru secara idempoten.
 *
 * Set `SKIP_DB_MIGRATE=true` bila ingin build tanpa menyentuh database (mis. uji build offline/CI).
 */
import { execSync } from "node:child_process";

const skip = process.env.SKIP_DB_MIGRATE === "true";
const dbUrl = (process.env.DATABASE_URL ?? "").trim();

if (skip) {
  console.log("[build] SKIP_DB_MIGRATE=true -> melewati prisma migrate deploy.");
  process.exit(0);
}

const isPlaceholder =
  !dbUrl ||
  dbUrl.startsWith("mysql://user:password@") ||
  dbUrl.includes("user:password@127.0.0.1:3306/monggaklip");

if (isPlaceholder) {
  console.warn("[build] DATABASE_URL kosong atau placeholder -> melewati prisma migrate deploy.");
  process.exit(0);
}

try {
  console.log("[build] Menjalankan prisma migrate deploy...");
  execSync("npx prisma migrate deploy", { stdio: "inherit" });
} catch (err) {
  console.error("[build] prisma migrate deploy gagal.");
  process.exit(1);
}
