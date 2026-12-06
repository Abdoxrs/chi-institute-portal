import { describe, expect, it } from "vitest";
import { getUploadValidationError } from "@/lib/upload-validation";
import { getSupabaseObjectPath } from "@/lib/supabase-storage";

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

  it("maps portal upload URLs to safe Supabase object keys", () => {
    expect(getSupabaseObjectPath("/uploads/lectures/123_abc_lecture.pdf")).toBe(
      "lectures/123_abc_lecture.pdf"
    );
    expect(getSupabaseObjectPath("/uploads/demo-sample.pdf")).toBe("demo-sample.pdf");
    expect(() => getSupabaseObjectPath("/uploads/lectures/../secret.pdf")).toThrow(
      "Invalid uploaded file path."
    );
  });
});
