import { expect, test } from "@playwright/test";
import { loginWithCredentials, logoutFromHeader } from "./helpers";

test.describe("Suite D: Online Exam Engine, Deadlines & Auto-Grading", () => {
  test("Doctor creates 10-min MCQ + T/F exam, Student takes it & gets instant auto-grade, blocks 2nd attempt", async ({
    page,
  }) => {
    const examTitle = `E2E Auto-Graded Exam ${Date.now()}`;

    // 1. Doctor creates a 10-minute exam on CS333 with 3 MCQ + 2 True/False (5 Qs = 25 marks)
    await loginWithCredentials(page, "hazem.mokhtar@chi.edu.eg", "Chi@2026");
    await page.goto("/doctor/exams");
    await page.getByRole("button", { name: "Create Online Exam" }).click();

    const modal = page.locator("div.fixed.inset-0");
    const modalCourseSelect = modal.locator("select").first();
    const cs333ExamVal = await modalCourseSelect
      .locator("option", { hasText: "CS333" })
      .getAttribute("value");
    await modalCourseSelect.selectOption(cs333ExamVal!);

    await page.getByPlaceholder("e.g. Midterm Quiz 2").fill(examTitle);
    await modal.locator('input[type="number"]').first().fill("10");

    // Add 2 more MCQs and 2 True/False to make 3 MCQ + 2 True/False
    await modal.getByRole("button", { name: "+ MCQ" }).click();
    await modal.getByRole("button", { name: "+ MCQ" }).click();
    await modal.getByRole("button", { name: "+ True/False" }).click();
    await modal.getByRole("button", { name: "+ True/False" }).click();

    const prompts = modal.getByPlaceholder("Enter question prompt...");
    await expect(prompts).toHaveCount(5);
    for (let i = 0; i < 5; i++) {
      await prompts.nth(i).fill(`E2E Question ${i + 1}`);
    }

    await modal.getByRole("button", { name: "Publish Exam" }).click();
    await expect(page.getByText("Online exam created and published.")).toBeVisible();
    await expect(page.getByText(examTitle)).toBeVisible();

    await logoutFromHeader(page);

    // 2. Student starts the active exam, sees live timer, answers 4 correct + 1 wrong, gets 20/25
    await loginWithCredentials(page, "basmala@example.com", "Chi@2026");
    await page.goto("/student/exams");

    const examCard = page.locator("div.rounded-xl", { hasText: examTitle }).first();
    await expect(examCard).toBeVisible();
    await examCard.getByRole("link", { name: "Start Online Exam" }).click();

    await page.getByRole("button", { name: "Start Exam Now" }).click();

    // Countdown timer should be visible (MM:SS)
    await expect(page.locator("div.font-mono", { hasText: /^\d{2}:\d{2}$/ })).toBeVisible();

    // Answer Q1-Q4 with option 0 (correct, 4 * 5 = 20) and Q5 with option 1 (wrong)
    for (let i = 0; i < 4; i++) {
      await page.locator(`input[name^="q_"]`).nth(i === 0 ? 0 : 0);
    }
    const questionCards = page.locator("div.rounded-xl", { hasText: "E2E Question" });
    for (let i = 0; i < 4; i++) {
      await questionCards.nth(i).locator('input[type="radio"]').nth(0).check();
    }
    await questionCards.nth(4).locator('input[type="radio"]').nth(1).check();

    await page.getByRole("button", { name: "Submit & Auto-Grade Exam" }).click();

    await expect(page.getByText("20 / 25")).toBeVisible();
    await expect(page.getByText("80%")).toBeVisible();

    // 3. Reloading blocks a second attempt
    await page.reload();
    await expect(page.getByText("20 / 25")).toBeVisible();
    await expect(page.getByRole("button", { name: "Submit & Auto-Grade Exam" })).toHaveCount(0);
  });

  test("enforces strict deadline on past-deadline exams", async ({ page }) => {
    // Doctor creates an exam whose deadline already passed 1 hour ago -> Student sees Closed (Deadline Passed)
    const pastTitle = `Expired E2E Exam ${Date.now()}`;
    await loginWithCredentials(page, "hazem.mokhtar@chi.edu.eg", "Chi@2026");
    await page.goto("/doctor/exams");
    await page.getByRole("button", { name: "Create Online Exam" }).click();

    const modal = page.locator("div.fixed.inset-0");
    const modalCourseSelect = modal.locator("select").first();
    const cs333ExamVal = await modalCourseSelect
      .locator("option", { hasText: "CS333" })
      .getAttribute("value");
    await modalCourseSelect.selectOption(cs333ExamVal!);
    await modal.getByPlaceholder("e.g. Midterm Quiz 2").fill(pastTitle);

    const twoHoursAgo = new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString().slice(0, 16);
    const oneHourAgo = new Date(Date.now() - 1 * 60 * 60 * 1000).toISOString().slice(0, 16);
    const dateInputs = modal.locator('input[type="datetime-local"]');
    await dateInputs.nth(0).fill(twoHoursAgo);
    await dateInputs.nth(1).fill(oneHourAgo);

    await modal.getByPlaceholder("Enter question prompt...").first().fill("Expired Q1");
    await modal.getByRole("button", { name: "Publish Exam" }).click();
    await expect(page.getByText("Online exam created and published.")).toBeVisible();

    await logoutFromHeader(page);

    await loginWithCredentials(page, "basmala@example.com", "Chi@2026");
    await page.goto("/student/exams");

    const expiredCard = page.locator("div.rounded-xl", { hasText: pastTitle }).first();
    await expect(expiredCard.getByText("Closed (Deadline Passed)")).toBeVisible();
    await expect(expiredCard.getByRole("button", { name: "Deadline Locked" })).toBeDisabled();
  });
});
