import path from "node:path";
import { describe, expect, it } from "vitest";
import { getUploadValidationError, isPathWithinDirectory } from "@/lib/upload-validation";

describe("upload validation", () => {
  it("accepts a PDF with the matching MIME type and file signature", () => {
    expect(
      getUploadValidationError(
        "lecture.pdf",
        "application/pdf",
        Buffer.from("%PDF-1.4\n"),
        "lectures"
      )
    ).toBeNull();
  });

  it("rejects a MIME type that does not match the extension", () => {
    expect(
      getUploadValidationError(
        "lecture.pdf",
        "text/plain",
        Buffer.from("%PDF-1.4\n"),
        "lectures"
      )
    ).toMatch(/MIME type/);
  });

  it("rejects a forged PDF extension when the content is not a PDF", () => {
    expect(
      getUploadValidationError("lecture.pdf", "application/pdf", Buffer.from("not a PDF"), "lectures")
    ).toMatch(/content/);
  });

  it("restricts avatar uploads to image formats and validates their signature", () => {
    expect(
      getUploadValidationError("avatar.pdf", "application/pdf", Buffer.from("%PDF-1.4\n"), "avatars")
    ).toMatch(/Avatar/);
    expect(
      getUploadValidationError("avatar.png", "image/png", Buffer.from("not a PNG"), "avatars")
    ).toMatch(/content/);
  });

  it("allows paths within uploads but rejects traversal and sibling-prefix paths", () => {
    const uploads = path.join(path.sep, "app", "public", "uploads");
    expect(isPathWithinDirectory(uploads, path.join(uploads, "a.pdf"))).toBe(true);
    expect(isPathWithinDirectory(uploads, `${uploads}-evil${path.sep}a.pdf`)).toBe(false);
    expect(isPathWithinDirectory(uploads, path.join(path.sep, "app", "secret.txt"))).toBe(false);
  });
});
