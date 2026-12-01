import "server-only";
import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { optionalEnv, requireEnv } from "@/lib/env";

/** Kredensial yang boleh diisi admin. Nilai mentah tidak pernah dikirim balik ke browser. */
export const INTEGRATION_SECRET_KEYS = [
  "APIFY_TOKEN",
  "BREVO_API_KEY",
  "BREVO_SENDER_EMAIL",
  "BREVO_SENDER_NAME",
  "CRON_SECRET",
] as const;

export type IntegrationSecretKey = (typeof INTEGRATION_SECRET_KEYS)[number];

const SECRET_KEY_SET = new Set<string>(INTEGRATION_SECRET_KEYS);

function encryptionKey(): Buffer {
  return scryptSync(requireEnv("AUTH_SECRET"), "monggaklip-integration-secrets", 32);
}

function encrypt(plain: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const data = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return `v1.${iv.toString("base64url")}.${cipher.getAuthTag().toString("base64url")}.${data.toString("base64url")}`;
}

function decrypt(payload: string): string | undefined {
  const [version, iv, tag, data] = payload.split(".");
  if (version !== "v1" || !iv || !tag || !data) return undefined;
  try {
    const decipher = createDecipheriv("aes-256-gcm", encryptionKey(), Buffer.from(iv, "base64url"));
    decipher.setAuthTag(Buffer.from(tag, "base64url"));
    return Buffer.concat([decipher.update(Buffer.from(data, "base64url")), decipher.final()]).toString("utf8");
  } catch {
    return undefined;
  }
}

function parseStored(raw: string | null | undefined): Record<string, string> {
  if (!raw) return {};
  try {
    const json = JSON.parse(raw) as unknown;
    if (!json || typeof json !== "object") return {};
    const out: Record<string, string> = {};
    for (const [key, value] of Object.entries(json)) {
      if (SECRET_KEY_SET.has(key) && typeof value === "string" && value) out[key] = value;
    }
    return out;
  } catch {
    return {};
  }
}

/** SQL mentah: kolom ini tidak lewat Prisma Client, jadi tetap terbaca sebelum generate ulang. */
async function readStored(): Promise<Record<string, string>> {
  const rows = await prisma.$queryRaw<Array<{ integrationSecrets: string | null }>>`
    SELECT integrationSecrets FROM PlatformConfig WHERE id = 'default' LIMIT 1
  `;
  return parseStored(rows[0]?.integrationSecrets);
}

function resolveOne(stored: Record<string, string>, key: IntegrationSecretKey): string | undefined {
  const fromDb = stored[key] ? decrypt(stored[key])?.trim() : undefined;
  return fromDb || optionalEnv(key);
}

/** Nilai dashboard jika ada, kalau tidak nilai .env. Kosong berarti belum dikonfigurasi. */
export async function getSecret(key: IntegrationSecretKey): Promise<string | undefined> {
  return resolveOne(await readStored(), key);
}

/** Status saja, tanpa nilai. Env dan database keduanya dihitung terpasang. */
export async function getSecretStatus(): Promise<Record<IntegrationSecretKey, boolean>> {
  const stored = await readStored();
  const status = {} as Record<IntegrationSecretKey, boolean>;
  for (const key of INTEGRATION_SECRET_KEYS) status[key] = Boolean(resolveOne(stored, key));
  return status;
}

/** Isi baru menimpa yang lama. Kunci yang tidak dikirim dibiarkan. */
export async function updateSecrets(input: Partial<Record<IntegrationSecretKey, string>>): Promise<void> {
  const { getPlatformConfig } = await import("@/services/platformConfig");
  await getPlatformConfig();
  const current = await readStored();
  for (const [key, value] of Object.entries(input)) {
    if (!SECRET_KEY_SET.has(key)) continue;
    const trimmed = value?.trim();
    if (!trimmed) continue;
    current[key] = encrypt(trimmed);
  }
  await prisma.$executeRaw`
    UPDATE PlatformConfig SET integrationSecrets = ${JSON.stringify(current)} WHERE id = 'default'
  `;
}
