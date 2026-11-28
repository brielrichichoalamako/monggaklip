import { createHash, randomBytes } from "node:crypto";

/** Token acak 32 byte (base64url). Dikirim ke email, tidak pernah disimpan mentah. */
export function generateToken(): string {
  return randomBytes(32).toString("base64url");
}

/** Hash SHA-256 untuk disimpan di database. */
export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}
