import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { setSessionCookie } from "@/lib/auth";
import { isDemoModeEnabled } from "@/lib/demo";
import { checkRateLimit, getClientAddress } from "@/lib/rate-limit";
import { getRoleHomePath } from "@/lib/utils";
import type { UserRole } from "@/lib/validation";

const demoSchema = z.object({
  academicId: z.string().min(1),
});

export async function POST(req: Request) {
  if (!isDemoModeEnabled()) {
    return NextResponse.json({ error: "Demo login is disabled." }, { status: 403 });
  }

  try {
    const body = await req.json();
    const parsed = demoSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid demo account" }, { status: 400 });
    }

    const accountLimit = await checkRateLimit([`demo-account:${parsed.data.academicId}`], {
      limit: 30,
      windowMs: 15 * 60 * 1000,
    });
    const addressLimit = await checkRateLimit(
      [`demo-ip:${getClientAddress(req.headers)}`],
      { limit: 120, windowMs: 15 * 60 * 1000 }
    );
    const retryAfterSeconds = Math.max(
      accountLimit.allowed ? 0 : accountLimit.retryAfterSeconds,
      addressLimit.allowed ? 0 : addressLimit.retryAfterSeconds
    );
    if (retryAfterSeconds > 0) {
      return NextResponse.json(
        { error: "Too many demo sign-in attempts. Try again later." },
        { status: 429, headers: { "Retry-After": String(retryAfterSeconds) } }
      );
    }

    const user = await prisma.user.findUnique({
      where: { academicId: parsed.data.academicId },
    });

    if (!user) {
      return NextResponse.json({ error: "Demo account not found" }, { status: 404 });
    }

    await setSessionCookie({
      sub: user.id,
      role: user.role as UserRole,
      academicId: user.academicId,
      sessionVersion: user.sessionVersion,
    });

    return NextResponse.json({
      redirectTo: getRoleHomePath(user.role),
    });
  } catch (err) {
    console.error("Demo login error:", err);
    return NextResponse.json({ error: "Demo login failed" }, { status: 500 });
  }
}
