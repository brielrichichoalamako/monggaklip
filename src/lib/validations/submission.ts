import { z } from "zod";
import { PLATFORMS } from "@/lib/constants";

export const submissionCreateSchema = z.object({
  campaignId: z.string().min(1),
  socialAccountId: z.string().min(1),
  videoUrl: z.string().trim().url("URL video tidak valid").max(500),
});
export type SubmissionCreateInput = z.infer<typeof submissionCreateSchema>;

export const submissionReviewSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("APPROVE"), submissionId: z.string().min(1) }),
  z.object({
    action: z.literal("REJECT"),
    submissionId: z.string().min(1),
    rejectionReason: z.string().trim().min(3, "Isi alasan penolakan").max(500),
  }),
]);

/** Body untuk /api/admin/submissions/[id]/review (id dari URL). */
export const submissionReviewBodySchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("APPROVE") }),
  z.object({
    action: z.literal("REJECT"),
    rejectionReason: z.string().trim().min(3, "Isi alasan penolakan").max(500),
  }),
]);

export const submissionRevokeSchema = z.object({
  reason: z.string().trim().min(3, "Isi alasan pencabutan").max(500),
});

export const manualViewsSchema = z.object({
  submissionId: z.string().min(1),
  recordedViews: z.coerce.number().int().min(0).max(2_000_000_000, "Jumlah views terlalu besar"),
});

export const syncSubmissionSchema = z.object({
  submissionId: z.string().min(1),
});

export const platformSchema = z.enum(PLATFORMS);
