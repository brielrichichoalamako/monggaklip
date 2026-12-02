import { z } from "zod";

export const closePeriodSchema = z.object({
  /** Menutup periode yang masih berjalan, sebelum tanggal cutoff terjadwal. */
  early: z.boolean().optional(),
});

export const payoutDateChangeSchema = z.object({
  payoutDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Pilih tanggal transfer"),
  reason: z.string().trim().min(5, "Isi alasan perubahan (minimal 5 karakter)").max(500),
});
