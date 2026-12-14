import { PrismaClient } from "@prisma/client";

const globalForPrisma = globalThis as unknown as {
  __edukotoPrisma?: PrismaClient;
};

export function hasDatabaseUrl(): boolean {
  const url = process.env.DATABASE_URL;
  return Boolean(url && url.trim().length > 0 && !url.includes("ep-example"));
}

export function getPrisma(): PrismaClient | null {
  if (!hasDatabaseUrl()) {
    return null;
  }
  if (!globalForPrisma.__edukotoPrisma) {
    globalForPrisma.__edukotoPrisma = new PrismaClient({
      log: ["error"],
    });
  }
  return globalForPrisma.__edukotoPrisma;
}
