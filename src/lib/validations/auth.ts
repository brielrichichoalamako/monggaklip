import { z } from "zod";

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .email("Format email tidak valid")
  .max(191);

export const passwordSchema = z
  .string()
  .min(8, "Password minimal 8 karakter")
  .max(72, "Password maksimal 72 karakter") // batas bcrypt
  .regex(/[A-Za-z]/, "Password harus mengandung huruf")
  .regex(/[0-9]/, "Password harus mengandung angka");

/** Teks bantuan password. Satu sumber dengan aturan di passwordSchema. */
export const PASSWORD_HINT = "Minimal 8 karakter, berisi huruf dan angka.";

/** Nomor WhatsApp wajib untuk semua akun clipper. Dipakai register, profil, dan lengkapi profil. */
export const whatsappSchema = z
  .string({ required_error: "Nomor WhatsApp wajib diisi" })
  .trim()
  .min(1, "Nomor WhatsApp wajib diisi")
  .regex(/^(\+?62|0)8[0-9]{7,11}$/, "Nomor WhatsApp tidak valid. Contoh: 08123456789");

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Nama minimal 2 karakter").max(100),
  email: emailSchema,
  whatsapp: whatsappSchema,
  password: passwordSchema,
});
export type RegisterInput = z.infer<typeof registerSchema>;

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Password wajib diisi").max(72),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const forgotPasswordSchema = z.object({
  email: emailSchema,
});

export const resetPasswordSchema = z
  .object({
    token: z.string().min(20).max(200),
    password: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((v) => v.password === v.confirmPassword, {
    message: "Konfirmasi password tidak sama",
    path: ["confirmPassword"],
  });
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;

export const verifyEmailSchema = z.object({
  token: z.string().min(20).max(200),
});
