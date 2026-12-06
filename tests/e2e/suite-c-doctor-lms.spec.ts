import { expect, test } from "@playwright/test";
import { createMinimalPdfBuffer, loginWithCredentials, logoutFromHeader } from "./helpers";

test.describe("Suite C: Doctor LMS — Materials, Sheet Submissions & Grading", () => {
  test("Doctor uploads Lecture & Sheet PDFs, Student downloads & submits, Doctor grades & locks re-upload", async ({
    page,
  }) => {
    const uniqueSuffix = Date.now();
    const lecTitle = `E2E Lecture ${uniqueSuffix}`;
    const sheetTitle = `E2E Sheet ${uniqueSuffix}`;

    // 1. Doctor uploads Lecture & Sheet PDFs for CS333
    await loginWithCredentials(page, "hazem.mokhtar@chi.edu.eg", "Chi@2026");
    await page.goto("/doctor/courses");
    const courseSelect = page.locator("select").first();
    const cs333Val = await courseSelect
      .locator("option", { hasText: "CS333" })
      .getAttribute("value");
    await courseSelect.selectOption(cs333Val!);

    // Upload Lecture
    await page.locator("select").nth(1).selectOption("LECTURE");
    await page.getByPlaceholder("Material title (optional)").fill(lecTitle);
    await page.locator('input[type="file"]').setInputFiles({
      name: `lec_${uniqueSuffix}.pdf`,
      mimeType: "application/pdf",
      buffer: createMinimalPdfBuffer(lecTitle),
    });
    await expect(page.getByText(lecTitle)).toBeVisible();

    // Upload Sheet
    await page.locator("select").nth(1).selectOption("SHEET");
    await page.getByPlaceholder("Material title (optional)").fill(sheetTitle);
    await page.locator('input[type="file"]').setInputFiles({
      name: `sheet_${uniqueSuffix}.pdf`,
      mimeType: "application/pdf",
      buffer: createMinimalPdfBuffer(sheetTitle),
    });
    await expect(page.getByText(sheetTitle)).toBeVisible();

    await logoutFromHeader(page);

    // 2. Student downloads Sheet PDF (200 OK) & uploads + re-uploads solution
    await loginWithCredentials(page, "basmala@example.com", "Chi@2026");
    await page.goto("/student/lectures");
    await expect(page.getByText(lecTitle)).toBeVisible();
    await expect(page.getByText(sheetTitle)).toBeVisible();

    const sheetCard = page.locator("div.rounded-xl", { hasText: sheetTitle }).last();
    const downloadHref = await sheetCard.locator("a").getAttribute("href");
    const downloadRes = await page.request.get(downloadHref!);
    expect(downloadRes.status()).toBe(200);
    expect((await downloadRes.body()).toString("utf8")).toContain("%PDF-1.4");

    // Upload solution v1
    await sheetCard.locator('input[type="file"]').setInputFiles({
      name: `sol_v1_${uniqueSuffix}.pdf`,
      mimeType: "application/pdf",
      buffer: createMinimalPdfBuffer("Solution V1"),
    });
    await expect(sheetCard.getByText(`Submitted (sol_v1_${uniqueSuffix}.pdf)`)).toBeVisible();

    // Re-upload solution v2 before grading
    await sheetCard.locator('input[type="file"]').setInputFiles({
      name: `sol_v2_${uniqueSuffix}.pdf`,
      mimeType: "application/pdf",
      buffer: createMinimalPdfBuffer("Solution V2"),
    });
    await expect(sheetCard.getByText(`Submitted (sol_v2_${uniqueSuffix}.pdf)`)).toBeVisible();

    await logoutFromHeader(page);

    // 3. Doctor views submission, downloads file, assigns 19/20 + feedback
    await loginWithCredentials(page, "hazem.mokhtar@chi.edu.eg", "Chi@2026");
    await page.goto("/doctor/grading");
    const gradingCourseSelect = page.locator("select").first();
    const cs333GradingVal = await gradingCourseSelect
      .locator("option", { hasText: "CS333" })
      .getAttribute("value");
    await gradingCourseSelect.selectOption(cs333GradingVal!);

    const subRow = page.locator("tr", { hasText: sheetTitle });
    await expect(subRow).toBeVisible();

    const studentSolHref = await subRow.locator("a").getAttribute("href");
    const solDownloadRes = await page.request.get(studentSolHref!);
    expect(solDownloadRes.status()).toBe(200);

    await subRow.locator('input[type="number"]').fill("19");
    await subRow.getByPlaceholder("Leave written feedback...").fill("Great E2E submission!");
    await subRow.getByRole("button", { name: "Grade" }).click();
    await expect(page.getByText("Sheet grade and feedback saved.")).toBeVisible();

    await logoutFromHeader(page);

    // 4. Student sees 19/20 + feedback and re-upload is blocked
    await loginWithCredentials(page, "basmala@example.com", "Chi@2026");
    await page.goto("/student/lectures");
    const gradedCard = page.locator("div.rounded-xl", { hasText: sheetTitle }).last();
    await expect(gradedCard.getByText("Graded: 19/20")).toBeVisible();
    await expect(gradedCard.getByText("Great E2E submission!")).toBeVisible();
    await expect(gradedCard.locator('input[type="file"]')).toHaveCount(0);
  });
});
