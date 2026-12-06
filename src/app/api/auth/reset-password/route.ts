import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { createHash } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { resetPasswordSchema } from "@/lib/validation";
import { checkRateLimit, getClientAddress } from "@/lib/rate-limit";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = resetPasswordSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid input" },
        { status: 400 }
      );
    }

    const tokenHash = createHash("sha256").update(parsed.data.token).digest("hex");
    const tokenLimit = await checkRateLimit([`reset-token:${tokenHash}`], {
      limit: 10,
      windowMs: 15 * 60 * 1000,
    });
    const addressLimit = await checkRateLimit(
      [`reset-confirm-ip:${getClientAddress(req.headers)}`],
      { limit: 30, windowMs: 15 * 60 * 1000 }
    );
    const retryAfterSeconds = Math.max(
      tokenLimit.allowed ? 0 : tokenLimit.retryAfterSeconds,
      addressLimit.allowed ? 0 : addressLimit.retryAfterSeconds
    );
    if (retryAfterSeconds > 0) {
      return NextResponse.json(
        { error: "Too many reset attempts. Try again later." },
        { status: 429, headers: { "Retry-After": String(retryAfterSeconds) } }
      );
    }

    const record = await prisma.passwordResetToken.findUnique({
      where: { tokenHash },
    });

    if (!record || record.usedAt || record.expiresAt < new Date()) {
      return NextResponse.json(
        { error: "Reset token is invalid or has expired." },
        { status: 400 }
      );
    }

    const passwordHash = await bcrypt.hash(parsed.data.newPassword, 10);

    const now = new Date();
    const consumed = await prisma.$transaction(async (tx) => {
      const claim = await tx.passwordResetToken.updateMany({
        where: { id: record.id, usedAt: null, expiresAt: { gt: now } },
        data: { usedAt: now },
      });
      if (claim.count !== 1) return false;

      await tx.user.update({
        where: { id: record.userId },
        data: { passwordHash, sessionVersion: { increment: 1 } },
      });
      await tx.passwordResetToken.updateMany({
        where: { userId: record.userId, usedAt: null },
        data: { usedAt: now },
      });
      return true;
    });
    if (!consumed) {
      return NextResponse.json(
        { error: "Reset token is invalid or has expired." },
        { status: 400 }
      );
    }

    return NextResponse.json({ message: "Password updated successfully. You can now log in." });
  } catch (err) {
    console.error("Reset password error:", err);
    return NextResponse.json({ error: "Failed to reset password" }, { status: 500 });
  }
}
