import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

function createPrismaClient() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    throw new Error("DATABASE_URL must be configured before connecting to PostgreSQL.");
  }
  if (!["postgres:", "postgresql:"].includes(new URL(connectionString).protocol)) {
    throw new Error("DATABASE_URL must use the postgresql:// protocol.");
  }

  return new PrismaClient({
    adapter: new PrismaPg({ connectionString, max: 1 }),
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });
}

export const prisma = globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
