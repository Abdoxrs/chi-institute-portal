import { NextResponse } from "next/server";
import fs from "fs/promises";
import path from "path";
import crypto from "crypto";
import { getCurrentUser } from "@/lib/auth";
import {
  getUploadValidationError,
  isPathWithinDirectory,
  type UploadFolder,
} from "@/lib/upload-validation";

const MAX_FILE_SIZE = 15 * 1024 * 1024; // 15 MB
const ALLOWED_FOLDERS: UploadFolder[] = ["lectures", "sheets", "submissions", "avatars"];

export async function POST(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const formData = await req.formData();
    const file = formData.get("file");
    const folderRaw = String(formData.get("folder") || "submissions");

    if (!ALLOWED_FOLDERS.includes(folderRaw as UploadFolder)) {
      return NextResponse.json({ error: "Invalid upload folder" }, { status: 400 });
    }
    const folder = folderRaw as UploadFolder;

    // Role checks per folder
    if ((folder === "lectures" || folder === "sheets") && user.role === "STUDENT") {
      return NextResponse.json({ error: "Students cannot upload course materials" }, { status: 403 });
    }
    if (folder === "submissions" && user.role !== "STUDENT") {
      return NextResponse.json({ error: "Only students can upload sheet solutions" }, { status: 403 });
    }

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }

    if (file.size <= 0 || file.size > MAX_FILE_SIZE) {
      return NextResponse.json({ error: "File must be between 1B and 15MB" }, { status: 400 });
    }

    const originalName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 180);
    if (!originalName || originalName === "." || originalName === "..") {
      return NextResponse.json({ error: "Invalid file name" }, { status: 400 });
    }
    const buffer = Buffer.from(await file.arrayBuffer());
    const validationError = getUploadValidationError(originalName, file.type, buffer, folder);
    if (validationError) {
      return NextResponse.json({ error: validationError }, { status: 400 });
    }

    const uniquePrefix = `${Date.now()}_${crypto.randomBytes(4).toString("hex")}`;
    const storedName = `${uniquePrefix}_${originalName}`;
    const uploadDir = path.join(process.cwd(), "public", "uploads", folder);
    const uploadsRoot = path.resolve(process.cwd(), "public", "uploads");
    const targetPath = path.resolve(uploadDir, storedName);
    if (!isPathWithinDirectory(uploadsRoot, targetPath)) {
      return NextResponse.json({ error: "Invalid upload path" }, { status: 400 });
    }
    await fs.mkdir(uploadDir, { recursive: true });

    await fs.writeFile(targetPath, buffer);

    return NextResponse.json({
      fileName: file.name,
      fileUrl: `/uploads/${folder}/${storedName}`,
      fileSize: file.size,
    });
  } catch (err) {
    console.error("Upload error:", err);
    return NextResponse.json({ error: "File upload failed" }, { status: 500 });
  }
}
