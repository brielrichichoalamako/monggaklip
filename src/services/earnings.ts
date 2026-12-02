import "server-only";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { roundMoney } from "@/lib/finance";
import { MONEY_SNAPSHOT_STATUSES, SETTLED_SNAPSHOT_STATUSES, UNSETTLED_SNAPSHOT_STATUS } from "@/lib/constants";

/**
 * Satu-satunya tempat yang membagi pendapatan menjadi "menunggu tutup buku" dan "sudah masuk saldo".
 * Dipakai oleh Setoran saya, daftar video admin, dan Performa supaya angkanya selalu sama.
 *
 * - unsettled: ViewSnapshot UNSETTLED (tercatat, masuk saldo saat tutup buku).
 * - settled: ViewSnapshot SETTLED atau INSTANT (sudah masuk saldo).
 * - VOIDED tidak dihitung.
 */
export type EarningsSplit = { unsettled: number; settled: number };

const SETTLED = new Set<string>(SETTLED_SNAPSHOT_STATUSES);

type MoneyRow = { settlementStatus: string; _sum: { calculatedEarnings: Prisma.Decimal | null } };

function addTo(split: EarningsSplit, row: MoneyRow) {
  const value = Number(row._sum.calculatedEarnings ?? 0);
  if (row.settlementStatus === UNSETTLED_SNAPSHOT_STATUS) split.unsettled += value;
  else if (SETTLED.has(row.settlementStatus)) split.settled += value;
}

function rounded(split: EarningsSplit): EarningsSplit {
  return { unsettled: roundMoney(split.unsettled), settled: roundMoney(split.settled) };
}

/** Pembagian pendapatan per setoran. Setoran tanpa snapshot uang tidak ada di map (anggap 0). */
export async function getEarningsBySubmission(submissionIds: string[]): Promise<Map<string, EarningsSplit>> {
  const result = new Map<string, EarningsSplit>();
  if (submissionIds.length === 0) return result;

  const rows = await prisma.viewSnapshot.groupBy({
    by: ["submissionId", "settlementStatus"],
    where: { submissionId: { in: submissionIds }, settlementStatus: { in: [...MONEY_SNAPSHOT_STATUSES] } },
    _sum: { calculatedEarnings: true },
  });
  for (const row of rows) {
    const split = result.get(row.submissionId) ?? { unsettled: 0, settled: 0 };
    addTo(split, row);
    result.set(row.submissionId, split);
  }
  for (const [id, split] of result) result.set(id, rounded(split));
  return result;
}

/** Total pendapatan untuk sekumpulan setoran (filter bebas: clipper, kampanye, atau satu video). */
export async function getEarningsTotals(submissionWhere: Prisma.ClipSubmissionWhereInput): Promise<EarningsSplit> {
  const rows = await prisma.viewSnapshot.groupBy({
    by: ["settlementStatus"],
    where: { submission: submissionWhere, settlementStatus: { in: [...MONEY_SNAPSHOT_STATUSES] } },
    _sum: { calculatedEarnings: true },
  });
  const split: EarningsSplit = { unsettled: 0, settled: 0 };
  for (const row of rows) addTo(split, row);
  return rounded(split);
}
