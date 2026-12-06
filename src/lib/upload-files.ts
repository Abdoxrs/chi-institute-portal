import fs from "node:fs/promises";
import path from "node:path";
import { prisma } from "@/lib/prisma";
import { isPathWithinDirectory } from "@/lib/upload-validation";

const UPLOAD_FOLDERS = new Set(["lectures", "sheets", "submissions", "avatars"]);

export async function removeUnreferencedUpload(fileUrl: string | null | undefined): Promise<void> {
  if (!fileUrl) return;
  const parts = fileUrl.split("/");
  if (
    parts.length !== 4 ||
    parts[0] !== "" ||
    parts[1] !== "uploads" ||
    !UPLOAD_FOLDERS.has(parts[2]) ||
    !parts[3] ||
    path.basename(parts[3]) !== parts[3]
  ) {
    return;
  }

  const uploadsRoot = path.resolve(process.cwd(), "public", "uploads");
  const target = path.resolve(uploadsRoot, parts[2], parts[3]);
  if (!isPathWithinDirectory(uploadsRoot, target)) return;

  const [materials, submissions, avatars] = await Promise.all([
    prisma.courseMaterial.count({ where: { fileUrl } }),
    prisma.sheetSubmission.count({ where: { fileUrl } }),
    prisma.user.count({ where: { avatarUrl: fileUrl } }),
  ]);
  if (materials + submissions + avatars > 0) return;

  try {
    await fs.unlink(target);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") {
      console.error("Could not remove unreferenced upload:", error);
    }
  }
}
