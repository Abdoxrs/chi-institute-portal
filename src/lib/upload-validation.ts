import path from "node:path";

export type UploadFolder = "lectures" | "sheets" | "submissions" | "avatars";

const DOCUMENT_TYPES: Record<string, { mimeTypes: string[]; signature: (data: Buffer) => boolean }> = {
  ".pdf": {
    mimeTypes: ["application/pdf"],
    signature: (data) => data.subarray(0, 5).toString("ascii") === "%PDF-",
  },
  ".doc": {
    mimeTypes: ["application/msword"],
    signature: (data) => data.subarray(0, 8).equals(Buffer.from("D0CF11E0A1B11AE1", "hex")),
  },
  ".docx": {
    mimeTypes: ["application/vnd.openxmlformats-officedocument.wordprocessingml.document"],
    signature: (data) => data.subarray(0, 4).equals(Buffer.from("504B0304", "hex")),
  },
  ".zip": {
    mimeTypes: ["application/zip", "application/x-zip-compressed"],
    signature: (data) =>
      data.subarray(0, 4).equals(Buffer.from("504B0304", "hex")) ||
      data.subarray(0, 4).equals(Buffer.from("504B0506", "hex")) ||
      data.subarray(0, 4).equals(Buffer.from("504B0708", "hex")),
  },
  ".txt": {
    mimeTypes: ["text/plain"],
    signature: (data) => !data.includes(0),
  },
  ".png": {
    mimeTypes: ["image/png"],
    signature: (data) => data.subarray(0, 8).equals(Buffer.from("89504E470D0A1A0A", "hex")),
  },
  ".jpg": {
    mimeTypes: ["image/jpeg"],
    signature: (data) => data.length >= 3 && data.subarray(0, 3).equals(Buffer.from("FFD8FF", "hex")),
  },
  ".jpeg": {
    mimeTypes: ["image/jpeg"],
    signature: (data) => data.length >= 3 && data.subarray(0, 3).equals(Buffer.from("FFD8FF", "hex")),
  },
  ".webp": {
    mimeTypes: ["image/webp"],
    signature: (data) =>
      data.length >= 12 &&
      data.subarray(0, 4).toString("ascii") === "RIFF" &&
      data.subarray(8, 12).toString("ascii") === "WEBP",
  },
  ".gif": {
    mimeTypes: ["image/gif"],
    signature: (data) =>
      ["GIF87a", "GIF89a"].includes(data.subarray(0, 6).toString("ascii")),
  },
};

const AVATAR_EXTENSIONS = new Set([".png", ".jpg", ".jpeg", ".webp", ".gif"]);

export function getUploadValidationError(
  fileName: string,
  mimeType: string,
  data: Buffer,
  folder: UploadFolder
): string | null {
  const extension = path.extname(fileName.replace(/[^a-zA-Z0-9._-]/g, "_")).toLowerCase();
  if (folder === "avatars" && !AVATAR_EXTENSIONS.has(extension)) {
    return "Avatar must be an image (png, jpg, webp, or gif)";
  }

  const fileType = DOCUMENT_TYPES[extension];
  if (!fileType) {
    return folder === "avatars"
      ? "Avatar must be an image (png, jpg, webp, or gif)"
      : "Allowed formats: PDF, DOC/DOCX, ZIP, TXT, PNG, or JPEG";
  }
  if (!fileType.mimeTypes.includes(mimeType.toLowerCase())) {
    return "File extension and MIME type do not match";
  }
  if (!fileType.signature(data)) {
    return "File content does not match its declared type";
  }
  return null;
}

export function isPathWithinDirectory(directory: string, target: string): boolean {
  const relativePath = path.relative(directory, target);
  return relativePath !== "" &&
    relativePath !== ".." &&
    !relativePath.startsWith(`..${path.sep}`) &&
    !path.isAbsolute(relativePath);
}
