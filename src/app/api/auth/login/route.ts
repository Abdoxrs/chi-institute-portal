import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { loginSchema } from "@/lib/validation";
import { setSessionCookie } from "@/lib/auth";
import { getRoleHomePath } from "@/lib/utils";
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
    const user = await prisma.user.findFirst({
      where: {
        OR: [
          { academicId: identifier },
          { email: identifier.toLowerCase() },
        ],
      },
    });

    if (!user) {
      return NextResponse.json({ error: "Invalid Academic ID / Email or password" }, { status: 401 });
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      return NextResponse.json({ error: "Invalid Academic ID / Email or password" }, { status: 401 });
    }

    await setSessionCookie({
      sub: user.id,
      role: user.role as UserRole,
      academicId: user.academicId,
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
