import "server-only";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ServiceError } from "@/lib/errors";
import { computeNetTransfer, formatIDR, roundMoney, withdrawDebitAmount } from "@/lib/finance";
import { paginate, type Paginated } from "@/lib/pagination";
import { assertValidObjectKey, MediaValidationError } from "@/lib/storage/media";
import { EARNING_LEDGER_TYPES, type PayoutStatus } from "@/lib/constants";
import type { BankAccountInput } from "@/lib/validations/payout";
import { getPlatformConfig } from "@/services/platformConfig";

export type BankSnapshot = { bankName: string; accountNumber: string; accountHolderName: string };

export function parseBankSnapshot(raw: string): BankSnapshot | null {
  try {
    const v = JSON.parse(raw) as Partial<BankSnapshot>;
    if (typeof v.bankName === "string" && typeof v.accountNumber === "string" && typeof v.accountHolderName === "string") {
      return { bankName: v.bankName, accountNumber: v.accountNumber, accountHolderName: v.accountHolderName };
    }
  } catch {
    // snapshot rusak: tampilkan sebagai tidak tersedia
  }
  return null;
}

export async function getBalance(userId: string, tx: Prisma.TransactionClient = prisma): Promise<number> {
  const agg = await tx.walletLedger.aggregate({ where: { userId }, _sum: { amount: true } });
  return roundMoney(Number(agg._sum.amount ?? 0));
}

export type WalletSummary = {
  balance: number;
  totalEarned: number;
  totalPaidOut: number;
  pendingPayout: { id: string; amountRequested: number; createdAt: Date } | null;
};

export async function getWalletSummary(userId: string): Promise<WalletSummary> {
  const [balance, earned, paid, pending] = await Promise.all([
    getBalance(userId),
    prisma.walletLedger.aggregate({ where: { userId, type: { in: [...EARNING_LEDGER_TYPES] } }, _sum: { amount: true } }),
    prisma.payoutRequest.aggregate({ where: { userId, status: "APPROVED_PAID" }, _sum: { netTransferAmount: true } }),
    prisma.payoutRequest.findFirst({ where: { userId, status: "PENDING" }, orderBy: { createdAt: "desc" } }),
  ]);
  return {
    balance,
    totalEarned: Number(earned._sum.amount ?? 0),
    totalPaidOut: Number(paid._sum.netTransferAmount ?? 0),
    pendingPayout: pending
      ? { id: pending.id, amountRequested: Number(pending.amountRequested), createdAt: pending.createdAt }
      : null,
  };
}

export async function listLedger(userId: string, page: number) {
  const where = { userId };
  const total = await prisma.walletLedger.count({ where });
  const pg = paginate(page, total);
  const items = await prisma.walletLedger.findMany({ where, orderBy: { createdAt: "desc" }, skip: pg.skip, take: pg.take });
  return { items, total, page: pg.page, pageCount: pg.pageCount };
}

export async function getBankAccount(userId: string) {
  return prisma.clipperBankAccount.findUnique({ where: { userId } });
}

export async function upsertBankAccount(userId: string, input: BankAccountInput) {
  return prisma.clipperBankAccount.upsert({
    where: { userId },
    update: input,
    create: { userId, ...input },
  });
}

/**
 * Ajukan penarikan. Saldo langsung dikunci dengan WITHDRAW_DEBIT agar tidak bisa ditarik dua kali.
 * Baris User dikunci FOR UPDATE supaya dua permintaan bersamaan tidak sama-sama lolos cek saldo.
 */
export async function requestPayout(userId: string, amountInput: number) {
  const cfg = await getPlatformConfig();
  const minWithdraw = Number(cfg.row.minWithdrawAmount);
  const adminFee = Number(cfg.row.adminTransferFee);
  const amount = roundMoney(amountInput);

  if (amount < minWithdraw) throw new ServiceError(`Minimal penarikan ${formatIDR(minWithdraw)}`);
  const net = computeNetTransfer(amount, adminFee);
  if (net <= 0) throw new ServiceError(`Jumlah harus lebih besar dari biaya admin ${formatIDR(adminFee)}`);

  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM User WHERE id = ${userId} FOR UPDATE`;

    const bank = await tx.clipperBankAccount.findUnique({ where: { userId } });
    if (!bank) throw new ServiceError("Lengkapi data rekening di Pengaturan sebelum menarik saldo");

    const pending = await tx.payoutRequest.count({ where: { userId, status: "PENDING" } });
    if (pending > 0) throw new ServiceError("Masih ada penarikan yang sedang diproses. Tunggu sampai selesai.");

    const balance = await getBalance(userId, tx);
    if (amount > balance) throw new ServiceError(`Saldo tidak cukup. Saldo tersedia ${formatIDR(balance)}`);

    const snapshot: BankSnapshot = {
      bankName: bank.bankName,
      accountNumber: bank.accountNumber,
      accountHolderName: bank.accountHolderName,
    };
    const payout = await tx.payoutRequest.create({
      data: {
        userId,
        amountRequested: amount,
        adminFee,
        netTransferAmount: net,
        bankSnapshot: JSON.stringify(snapshot),
        status: "PENDING",
      },
    });
    await tx.walletLedger.create({
      data: {
        userId,
        type: "WITHDRAW_DEBIT",
        amount: withdrawDebitAmount(amount),
        referenceId: payout.id,
        description: `Penarikan ke ${bank.bankName} ${maskAccount(bank.accountNumber)}`,
      },
    });
    return payout;
  });
}

export function maskAccount(accountNumber: string): string {
  return accountNumber.length <= 4 ? accountNumber : `••••${accountNumber.slice(-4)}`;
}

export async function reviewPayout(
  payoutId: string,
  decision:
    | { action: "APPROVE_PAID"; receiptObjectKey: string; adminNotes?: string }
    | { action: "REJECT"; adminNotes: string },
) {
  if (decision.action === "APPROVE_PAID") {
    try {
      assertValidObjectKey(decision.receiptObjectKey);
    } catch (err) {
      if (err instanceof MediaValidationError) throw new ServiceError("Bukti transfer tidak valid. Unggah ulang.");
      throw err;
    }
    if (!decision.receiptObjectKey.startsWith("receipts/")) throw new ServiceError("Bukti transfer tidak valid. Unggah ulang.");
  }

  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM PayoutRequest WHERE id = ${payoutId} FOR UPDATE`;
    const payout = await tx.payoutRequest.findUnique({
      where: { id: payoutId },
      include: { user: { select: { name: true, email: true } } },
    });
    if (!payout) throw new ServiceError("Penarikan tidak ditemukan", 404);
    if (payout.status !== "PENDING") throw new ServiceError("Penarikan ini sudah diproses");

    const now = new Date();
    if (decision.action === "APPROVE_PAID") {
      const updated = await tx.payoutRequest.update({
        where: { id: payoutId },
        data: {
          status: "APPROVED_PAID",
          receiptObjectKey: decision.receiptObjectKey,
          adminNotes: decision.adminNotes || null,
          processedAt: now,
        },
      });
      return { ...updated, user: payout.user };
    }

    const updated = await tx.payoutRequest.update({
      where: { id: payoutId },
      data: { status: "REJECTED", adminNotes: decision.adminNotes, processedAt: now },
    });
    await tx.walletLedger.create({
      data: {
        userId: payout.userId,
        type: "WITHDRAW_REFUND",
        amount: roundMoney(Number(payout.amountRequested)),
        referenceId: payout.id,
        description: "Pengembalian penarikan yang ditolak",
      },
    });
    return { ...updated, user: payout.user };
  });
}

/**
 * Clipper membatalkan penarikan yang belum diproses admin. Status jadi REJECTED dan saldo dikembalikan
 * lewat WITHDRAW_REFUND (ledger tetap hanya INSERT). Baris payout dikunci supaya tidak bentrok dengan review admin.
 */
export async function cancelPayout(userId: string, payoutId: string) {
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM PayoutRequest WHERE id = ${payoutId} FOR UPDATE`;
    const payout = await tx.payoutRequest.findFirst({ where: { id: payoutId, userId } });
    if (!payout) throw new ServiceError("Penarikan tidak ditemukan", 404);
    if (payout.status !== "PENDING") throw new ServiceError("Penarikan ini sudah diproses admin, tidak bisa dibatalkan");

    await tx.payoutRequest.update({
      where: { id: payoutId },
      data: { status: "REJECTED", adminNotes: "Dibatalkan oleh clipper", processedAt: new Date() },
    });
    await tx.walletLedger.create({
      data: {
        userId,
        type: "WITHDRAW_REFUND",
        amount: roundMoney(Number(payout.amountRequested)),
        referenceId: payout.id,
        description: "Pengembalian penarikan yang dibatalkan",
      },
    });
    return { amount: Number(payout.amountRequested) };
  });
}

const payoutSettlementInclude = {
  select: {
    id: true,
    periodKey: true,
    campaignCount: true,
    submissionCount: true,
    totalViews: true,
    totalAmount: true,
    items: {
      include: { campaign: { select: { id: true, title: true } } },
    },
  },
} satisfies Prisma.MonthlySettlementDefaultArgs;

export async function listPayoutsClipper(userId: string, page: number) {
  const where = { userId };
  const total = await prisma.payoutRequest.count({ where });
  const pg = paginate(page, total);
  const items = await prisma.payoutRequest.findMany({
    where,
    orderBy: { createdAt: "desc" },
    skip: pg.skip,
    take: pg.take,
    include: { settlement: payoutSettlementInclude },
  });
  return { items, total, page: pg.page, pageCount: pg.pageCount };
}

const adminPayoutInclude = {
  user: { select: { id: true, name: true, email: true, whatsapp: true } },
  settlement: payoutSettlementInclude,
} satisfies Prisma.PayoutRequestInclude;

export type AdminPayoutRow = Prisma.PayoutRequestGetPayload<{ include: typeof adminPayoutInclude }>;

export async function listPayoutPeriods(): Promise<string[]> {
  const rows = await prisma.payoutRequest.findMany({
    where: { periodKey: { not: null } },
    distinct: ["periodKey"],
    orderBy: { periodKey: "desc" },
    select: { periodKey: true },
  });
  return rows.flatMap((r) => (r.periodKey ? [r.periodKey] : []));
}

export async function listPayoutsAdmin(params: {
  status?: PayoutStatus;
  periodKey?: string;
  q?: string;
  page: number;
}): Promise<Paginated<AdminPayoutRow>> {
  const where: Prisma.PayoutRequestWhereInput = {
    ...(params.status ? { status: params.status } : {}),
    ...(params.periodKey ? { periodKey: params.periodKey } : {}),
    ...(params.q
      ? { OR: [{ user: { email: { contains: params.q } } }, { user: { name: { contains: params.q } } }] }
      : {}),
  };
  const total = await prisma.payoutRequest.count({ where });
  const pg = paginate(params.page, total);
  const items = await prisma.payoutRequest.findMany({
    where,
    orderBy: { createdAt: params.status === "PENDING" ? "asc" : "desc" },
    skip: pg.skip,
    take: pg.take,
    include: adminPayoutInclude,
  });
  return { items, total, page: pg.page, pageCount: pg.pageCount };
}
