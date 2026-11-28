import { PrismaClient } from "@prisma/client";

// Singleton: mencegah banyak koneksi saat hot reload di dev.
// Hostinger menjalankan satu proses Node.js, jadi satu PrismaClient cukup.

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
