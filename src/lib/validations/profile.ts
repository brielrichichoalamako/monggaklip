import { z } from "zod";
import { emailSchema, passwordSchema, whatsappSchema } from "@/lib/validations/auth";

const avatarKeySchema = z
  .string()
  .regex(/^avatars\/\d{4}\/\d{2}\/[a-f0-9]{32}\.webp$/, "Foto profil tidak valid")
  .nullable()
  .optional();

export const profileSchema = z.object({
  name: z.string().trim().min(2, "Nama minimal 2 karakter").max(100),
  whatsapp: whatsappSchema,
  image: avatarKeySchema,
});
export type ProfileInput = z.infer<typeof profileSchema>;

/** Profil admin: nama wajib, WhatsApp opsional (kosong dianggap tidak diisi). */
export const adminProfileSchema = z.object({
  name: z.string().trim().min(2, "Nama minimal 2 karakter").max(100),
  whatsapp: z.preprocess((v) => (typeof v === "string" && v.trim() === "" ? undefined : v), whatsappSchema.optional()),
  image: avatarKeySchema,
});
export type AdminProfileInput = z.infer<typeof adminProfileSchema>;

export const userStatusSchema = z.object({
  isActive: z.boolean(),
});

/** Password opsional: kosong berarti admin hanya bisa masuk lewat Google dengan email yang sama. */
export const createAdminSchema = z.object({
  name: z.string().trim().min(2, "Nama minimal 2 karakter").max(100),
  email: emailSchema,
  password: z.preprocess((v) => (typeof v === "string" && v === "" ? undefined : v), passwordSchema.optional()),
});
export type CreateAdminInput = z.infer<typeof createAdminSchema>;
