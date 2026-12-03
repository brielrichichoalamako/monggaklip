import { PrismaClient } from "@prisma/client";

// Singleton di globalThis (dev & production):
// Hostinger menjalankan satu proses Node.js dengan batas max_user_connections MySQL,
// jadi menjaga tepat satu PrismaClient mencegah kebocoran pool koneksi.

const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });

globalForPrisma.prisma = prisma;
