import { NextResponse } from "next/server";
import { createHash, randomBytes } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { isDemoModeEnabled } from "@/lib/demo";
import { forgotPasswordSchema } from "@/lib/validation";
import { checkRateLimit, getClientAddress } from "@/lib/rate-limit";
import { assertPasswordResetMailConfiguration, sendPasswordResetEmail } from "@/lib/mail";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = forgotPasswordSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid email" },
        { status: 400 }
      );
    }

    const accountLimit = await checkRateLimit(
      [`reset-email:${parsed.data.email.toLowerCase()}`],
      { limit: 6, windowMs: 60 * 60 * 1000 }
    );
    const addressLimit = await checkRateLimit([`reset-ip:${getClientAddress(req.headers)}`], {
      limit: 30,
      windowMs: 60 * 60 * 1000,
    });
    const retryAfterSeconds = Math.max(
      accountLimit.allowed ? 0 : accountLimit.retryAfterSeconds,
      addressLimit.allowed ? 0 : addressLimit.retryAfterSeconds
    );
    if (retryAfterSeconds > 0) {
      return NextResponse.json(
        { error: "Too many reset requests. Try again later." },
        { status: 429, headers: { "Retry-After": String(retryAfterSeconds) } }
      );
    }

    if (!isDemoModeEnabled()) {
      assertPasswordResetMailConfiguration();
    }

    const user = await prisma.user.findUnique({
      where: { email: parsed.data.email.toLowerCase() },
    });

    if (!user) {
      return NextResponse.json({
        message: "If an account with that email exists, a reset link will be sent.",
      });
    }

    const token = randomBytes(32).toString("hex");
    const tokenHash = createHash("sha256").update(token).digest("hex");
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000);

    const record = await prisma.passwordResetToken.create({
      data: {
        tokenHash,
        userId: user.id,
        expiresAt,
      },
    });

    const resetUrl = new URL(
      "/reset-password",
      process.env.APP_URL || new URL(req.url).origin
    );
    resetUrl.searchParams.set("token", token);
    if (!isDemoModeEnabled()) {
      try {
        await sendPasswordResetEmail(user.email, user.name, resetUrl.toString());
      } catch (error) {
        await prisma.passwordResetToken.delete({ where: { id: record.id } });
        throw error;
      }
    }

    return NextResponse.json({
      message: "If an account with that email exists, a reset link will be sent.",
      ...(isDemoModeEnabled()
        ? { demoResetUrl: `/reset-password?token=${token}` }
        : {}),
    });
  } catch (err) {
    console.error("Forgot password error:", err);
    return NextResponse.json({ error: "Failed to process request" }, { status: 500 });
  }
}
