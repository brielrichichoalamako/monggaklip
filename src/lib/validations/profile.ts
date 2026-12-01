import { z } from "zod";
import { emailSchema, passwordSchema, whatsappSchema } from "@/lib/validations/auth";

export const profileSchema = z.object({
  name: z.string().trim().min(2, "Nama minimal 2 karakter").max(100),
  whatsapp: whatsappSchema,
});
export type ProfileInput = z.infer<typeof profileSchema>;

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
