import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { setSessionCookie } from "@/lib/auth";
import { getRoleHomePath } from "@/lib/utils";
import type { UserRole } from "@/lib/validation";

const demoSchema = z.object({
  academicId: z.string().min(1),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const parsed = demoSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid demo account" }, { status: 400 });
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
    });

    return NextResponse.json({
      redirectTo: getRoleHomePath(user.role),
    });
  } catch (err) {
    console.error("Demo login error:", err);
    return NextResponse.json({ error: "Demo login failed" }, { status: 500 });
  }
}
