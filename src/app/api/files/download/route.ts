import { NextResponse } from "next/server";
import fs from "fs/promises";
import path from "path";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { isPathWithinDirectory } from "@/lib/upload-validation";

type SessionUser = NonNullable<Awaited<ReturnType<typeof getCurrentUser>>>;

/**
 * Uploaded files are private by default. Access is granted by ownership,
 * course assignment, enrollment, or the admin role — never by knowing a URL.
 */
async function canAccessUpload(user: SessionUser, fileUrl: string): Promise<boolean> {
  if (user.role === "ADMIN") return true;

  const relativePath = fileUrl.replace(/^\/+/, "");
  const [root, folder] = relativePath.split("/");
  if (root !== "uploads") return false;

  if (folder === "avatars") return true;

  if (folder === "submissions") {
    const submission = await prisma.sheetSubmission.findFirst({
      where: { fileUrl },
      select: { studentId: true, course: { select: { doctorId: true } } },
    });
    if (!submission) return false;
    return submission.studentId === user.id || submission.course.doctorId === user.id;
  }

  if (folder === "lectures" || folder === "sheets") {
    const material = await prisma.courseMaterial.findFirst({
      where: { fileUrl },
      select: { courseId: true, course: { select: { doctorId: true } } },
    });
    if (!material) return false;
    if (material.course.doctorId === user.id) return true;

    const enrollment = await prisma.enrollment.findUnique({
      where: {
        studentId_courseId: {
          studentId: user.id,
          courseId: material.courseId,
        },
      },
      select: { id: true },
    });
    return Boolean(enrollment);
  }

  return false;
}

export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const fileUrl = searchParams.get("path") || "";
  const downloadName = searchParams.get("name") || "";

  if (!fileUrl.startsWith("/uploads/")) {
    return NextResponse.json({ error: "Invalid file path" }, { status: 400 });
  }

  const relativePath = fileUrl.replace(/^\/+/, "");
  const uploadsRoot = path.resolve(process.cwd(), "public", "uploads");
  const targetPath = path.resolve(process.cwd(), "public", relativePath);

  if (!isPathWithinDirectory(uploadsRoot, targetPath)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  if (!(await canAccessUpload(user, fileUrl))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  try {
    const data = await fs.readFile(targetPath);
    const baseName = downloadName || path.basename(targetPath);
    const ext = path.extname(targetPath).toLowerCase();
    const contentType =
      ext === ".pdf"
        ? "application/pdf"
        : ext === ".png"
        ? "image/png"
        : ext === ".jpg" || ext === ".jpeg"
        ? "image/jpeg"
        : ext === ".webp"
        ? "image/webp"
        : ext === ".gif"
        ? "image/gif"
        : "application/octet-stream";

    // Avatars are rendered inline by the header/profile UI; documents are
    // always forced downloads.
    const disposition = ext === ".png" || ext === ".jpg" || ext === ".jpeg" || ext === ".webp" || ext === ".gif"
      ? "inline"
      : "attachment";

    return new NextResponse(data, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Content-Disposition": `${disposition}; filename="${encodeURIComponent(baseName)}"`,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store",
      },
    });
  } catch {
    return NextResponse.json({ error: "File not found" }, { status: 404 });
  }
}
