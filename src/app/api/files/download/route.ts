import { NextResponse } from "next/server";
import path from "path";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getSupabaseObjectPath, getSupabaseStorage } from "@/lib/supabase-storage";

type SessionUser = NonNullable<Awaited<ReturnType<typeof getCurrentUser>>>;

/**
 * Uploaded files are private by default. Access is granted by ownership,
 * course assignment, enrollment, or the admin role — never by knowing a URL.
 */
async function canAccessUpload(user: SessionUser, fileUrl: string): Promise<boolean> {
  if (user.role === "ADMIN") return true;

  const relativePath = fileUrl.replace(/^\/+/, "");
  if (!relativePath.startsWith("uploads/")) return false;
  const folder = relativePath.split("/")[1];

  if (folder === "avatars") return true;

  const submissions = await prisma.sheetSubmission.findMany({
    where: { fileUrl },
    select: { studentId: true, course: { select: { doctorId: true } } },
  });
  if (submissions.some(
    (submission) => submission.studentId === user.id || submission.course.doctorId === user.id
  )) {
    return true;
  }

  if (folder === "submissions") return false;

  const materials = await prisma.courseMaterial.findMany({
    where: { fileUrl },
    select: {
      course: {
        select: {
          doctorId: true,
          enrollments: {
            where: { studentId: user.id },
            select: { id: true },
          },
        },
      },
    },
  });
  return materials.some(
    (material) =>
      material.course.doctorId === user.id || material.course.enrollments.length > 0
  );
}

function getContentType(fileUrl: string): string {
  const extension = path.extname(fileUrl).toLowerCase();
  return (
    {
      ".pdf": "application/pdf",
      ".png": "image/png",
      ".jpg": "image/jpeg",
      ".jpeg": "image/jpeg",
      ".webp": "image/webp",
      ".gif": "image/gif",
    }[extension] ?? "application/octet-stream"
  );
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

  let objectPath: string | null;
  try {
    objectPath = getSupabaseObjectPath(fileUrl);
  } catch {
    return NextResponse.json({ error: "Invalid file path" }, { status: 400 });
  }

  if (!(await canAccessUpload(user, fileUrl))) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  if (!objectPath) {
    return NextResponse.json({ error: "Invalid file path" }, { status: 400 });
  }
  const { client, bucket } = getSupabaseStorage();
  const { data: file, error } = await client.storage.from(bucket).download(objectPath);
  if (error || !file) {
    console.error("Supabase file download failed:", error);
    return NextResponse.json({ error: "File could not be retrieved from storage" }, { status: 502 });
  }
  const data = new Uint8Array(await file.arrayBuffer());

  const baseName = path.basename(downloadName || fileUrl);
  const extension = path.extname(baseName).toLowerCase();
  const isImage = [".png", ".jpg", ".jpeg", ".webp", ".gif"].includes(extension);

  return new NextResponse(data, {
    status: 200,
    headers: {
      "Content-Type": getContentType(fileUrl),
      "Content-Disposition": `${isImage ? "inline" : "attachment"}; filename="${encodeURIComponent(baseName)}"`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
}
