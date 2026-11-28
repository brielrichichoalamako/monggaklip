import { z } from "zod";

/**
 * Field angka opsional dari form HTML. String kosong ("") dianggap null,
 * bukan 0. Ini mencegah input kosong berubah jadi cap 0 atau batas 0.
 */
export function optionalNumber(schema: z.ZodNumber) {
  return z.preprocess(
    (v) => (v === "" || v === undefined || v === null ? null : v),
    schema.nullable(),
  );
}
