import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { loginSchema } from "@/lib/validation";
import { setSessionCookie } from "@/lib/auth";
import { getRoleHomePath } from "@/lib/utils";
import { getClientAddress, checkRateLimit } from "@/lib/rate-limit";
import type { UserRole } from "@/lib/validation";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid credentials format" },
        { status: 400 }
      );
    }

    const { identifier, password } = parsed.data;
    const clientAddress = getClientAddress(req.headers);
    const addressLimit = await checkRateLimit([`login-ip:${clientAddress}`], {
      limit: 120,
      windowMs: 15 * 60 * 1000,
    });
    if (!addressLimit.allowed) {
      return NextResponse.json(
        { error: "Too many sign-in attempts. Try again later." },
        {
          status: 429,
          headers: { "Retry-After": String(addressLimit.retryAfterSeconds) },
        }
      );
    }

    const user = await prisma.user.findFirst({
      where: {
        OR: [{ academicId: identifier }, { email: identifier.toLowerCase() }],
      },
    });
    if (!user) {
      const accountLimit = await checkRateLimit([`login-account:${identifier.toLowerCase()}`], {
        limit: 12,
        windowMs: 15 * 60 * 1000,
      });
      if (!accountLimit.allowed) {
        return NextResponse.json(
          { error: "Too many sign-in attempts. Try again later." },
          {
            status: 429,
            headers: { "Retry-After": String(accountLimit.retryAfterSeconds) },
          }
        );
      }
      return NextResponse.json({ error: "Invalid Academic ID / Email or password" }, { status: 401 });
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      const accountLimit = await checkRateLimit([`login-account:${user.id}`], {
        limit: 12,
        windowMs: 15 * 60 * 1000,
      });
      if (!accountLimit.allowed) {
        return NextResponse.json(
          { error: "Too many sign-in attempts. Try again later." },
          {
            status: 429,
            headers: { "Retry-After": String(accountLimit.retryAfterSeconds) },
          }
        );
      }
      return NextResponse.json({ error: "Invalid Academic ID / Email or password" }, { status: 401 });
    }

    await setSessionCookie({
      sub: user.id,
      role: user.role as UserRole,
      academicId: user.academicId,
      sessionVersion: user.sessionVersion,
    });

    return NextResponse.json({
      user: { id: user.id, name: user.name, role: user.role, academicId: user.academicId },
      redirectTo: getRoleHomePath(user.role),
    });
  } catch (err) {
    console.error("Login error:", err);
    return NextResponse.json({ error: "Authentication failed" }, { status: 500 });
  }
}
