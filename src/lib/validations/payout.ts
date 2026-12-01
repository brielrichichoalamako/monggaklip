import { z } from "zod";
import { PAYOUT_STATUSES } from "@/lib/constants";

export const bankAccountSchema = z.object({
  // Bebas: daftar di constants hanya saran, tujuan lain boleh ditulis sendiri.
  bankName: z.string().trim().min(2, "Pilih atau tulis nama bank / e-wallet").max(60, "Nama bank terlalu panjang"),
  accountNumber: z
    .string()
    .trim()
    .regex(/^[0-9]{6,20}$/, "Nomor rekening hanya angka (6-20 digit)"),
  accountHolderName: z.string().trim().min(3, "Nama pemilik rekening minimal 3 karakter").max(100),
});
export type BankAccountInput = z.infer<typeof bankAccountSchema>;

export const payoutRequestSchema = z.object({
  amount: z.coerce.number().positive("Jumlah harus lebih dari 0").max(1_000_000_000),
});
export type PayoutRequestInput = z.infer<typeof payoutRequestSchema>;

export const payoutReviewSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("APPROVE_PAID"),
    payoutId: z.string().min(1),
    receiptObjectKey: z.string().min(1, "Upload bukti transfer dulu"),
    adminNotes: z.string().trim().max(500).optional(),
  }),
  z.object({
    action: z.literal("REJECT"),
    payoutId: z.string().min(1),
    adminNotes: z.string().trim().min(3, "Isi alasan penolakan").max(500),
  }),
]);

/** Body untuk /api/admin/payouts/[id]/review (id dari URL). */
export const payoutReviewBodySchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("APPROVE_PAID"),
    receiptObjectKey: z.string().min(1, "Upload bukti transfer dulu"),
    adminNotes: z.string().trim().max(500).optional(),
  }),
  z.object({
    action: z.literal("REJECT"),
    adminNotes: z.string().trim().min(3, "Isi alasan penolakan").max(500),
  }),
]);

export const payoutStatusFilterSchema = z.enum(PAYOUT_STATUSES);
