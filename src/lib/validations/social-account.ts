import { z } from "zod";
import { PLATFORMS } from "@/lib/constants";

export const socialAccountCreateSchema = z.object({
  platform: z.enum(PLATFORMS),
  username: z
    .string()
    .trim()
    .min(2, "Username minimal 2 karakter")
    .max(60)
    .regex(/^@?[A-Za-z0-9._]+$/, "Username hanya huruf, angka, titik, dan garis bawah")
    .transform((v) => v.replace(/^@/, "").toLowerCase()),
  profileUrl: z.string().trim().url("URL profil tidak valid").max(300),
});
export type SocialAccountCreateInput = z.infer<typeof socialAccountCreateSchema>;

export const socialAccountVerifySchema = z.object({
  socialAccountId: z.string().min(1),
  decision: z.enum(["VERIFIED", "REJECTED"]),
});
