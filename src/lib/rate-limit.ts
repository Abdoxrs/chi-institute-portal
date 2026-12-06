import { createHash } from "node:crypto";
import { prisma } from "@/lib/prisma";

export function getClientAddress(headers: Headers): string {
  const address =
    headers.get("x-real-ip")?.trim() ||
    headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "unknown";
  return address.slice(0, 128);
}

export async function checkRateLimit(
  identifiers: string[],
  options: { limit: number; windowMs: number }
): Promise<{ allowed: boolean; retryAfterSeconds: number }> {
  const now = new Date();
  const resetAt = new Date(now.getTime() + options.windowMs);
  let latestRetryAfter = 0;

  for (const identifier of identifiers) {
    const key = createHash("sha256").update(identifier).digest("hex");
    await prisma.$executeRaw`
      INSERT INTO "RateLimitBucket" ("key", "count", "resetAt")
      VALUES (${key}, 1, ${resetAt})
      ON CONFLICT ("key") DO UPDATE SET
        "count" = CASE
          WHEN "RateLimitBucket"."resetAt" <= ${now} THEN 1
          ELSE "RateLimitBucket"."count" + 1
        END,
        "resetAt" = CASE
          WHEN "RateLimitBucket"."resetAt" <= ${now} THEN ${resetAt}
          ELSE "RateLimitBucket"."resetAt"
        END
    `;

    const bucket = await prisma.rateLimitBucket.findUnique({ where: { key } });
    if (!bucket) throw new Error("Rate-limit bucket was not created.");

    if (bucket.count > options.limit) {
      latestRetryAfter = Math.max(
        latestRetryAfter,
        Math.ceil((bucket.resetAt.getTime() - now.getTime()) / 1000)
      );
    }
  }

  if (Math.random() < 0.01) {
    await prisma.rateLimitBucket.deleteMany({ where: { resetAt: { lt: now } } });
  }

  return {
    allowed: latestRetryAfter === 0,
    retryAfterSeconds: latestRetryAfter,
  };
}
