import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { finalizeExpiredExamAttempts } from "@/lib/exam-maintenance";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    return NextResponse.json({ error: "Exam reconciliation is not configured." }, { status: 503 });
  }

  const authorization = req.headers.get("authorization") || "";
  const provided = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
  const providedBuffer = Buffer.from(provided);
  const secretBuffer = Buffer.from(secret);
  if (
    providedBuffer.length !== secretBuffer.length ||
    !timingSafeEqual(providedBuffer, secretBuffer)
  ) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const finalized = await finalizeExpiredExamAttempts();
    return NextResponse.json({ finalized });
  } catch (error) {
    console.error("Expired exam reconciliation failed:", error);
    return NextResponse.json({ error: "Exam reconciliation failed." }, { status: 500 });
  }
}
