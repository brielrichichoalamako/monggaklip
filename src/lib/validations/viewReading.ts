import { z } from "zod";

const ids = z.array(z.string().min(1).max(64)).min(1, "Pilih minimal satu video").max(100, "Maksimal 100 video sekali proses");

export const approveReadingsSchema = z.object({ ids });

export const rejectReadingsSchema = z.object({
  ids,
  note: z.string().trim().max(500).optional(),
});

export const holdReadingsSchema = z.object({
  ids,
  note: z.string().trim().max(500).optional(),
});

export const resumeReadingsSchema = z.object({ ids });
