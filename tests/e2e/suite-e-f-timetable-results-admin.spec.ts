import { expect, test } from "@playwright/test";
import { loginWithCredentials, logoutFromHeader } from "./helpers";

test.describe("Suite E & F: Timetables, Results/CGPA & Admin/Attendance Controls", () => {
  test("displays dynamic weekly timetable and accurate multi-semester transcript & CGPA", async ({
    page,
  }) => {
    await loginWithCredentials(page, "basmala@example.com", "Chi@2026");

    // 1. Dynamic Weekly Timetable
    await page.goto("/student/timetable");
    await expect(page.getByText("CS333").first()).toBeVisible();
    await expect(page.getByText("Web Programming").first()).toBeVisible();
    await expect(page.getByText("LECTURE").first()).toBeVisible();
    await expect(page.getByText("LAB").first()).toBeVisible();
    await expect(page.getByText("Dr. Hazem Mokhtar").first()).toBeVisible();

    // 2. Multi-Semester Results & CGPA
    await page.goto("/student/results");
    await expect(page.getByText("Cumulative GPA")).toBeVisible();

    const termSelect = page.locator("select").first();
    // Switch to Year 1 - Sem 1
    await termSelect.selectOption("Y1S1");
    await expect(page.getByRole("cell", { name: "CS101" })).toBeVisible();
    await expect(page.getByRole("cell", { name: "MATH101" })).toBeVisible();
    await expect(page.getByRole("cell", { name: "Pass" }).first()).toBeVisible();

    // Switch to Year 2 - Sem 2
    await termSelect.selectOption("Y2S2");
    await expect(page.getByRole("cell", { name: "CS203" })).toBeVisible();
    await expect(page.getByRole("cell", { name: "STAT202" })).toBeVisible();
  });

  test("Admin creates new course & assigns Doctor, and Doctor attendance updates Student KPI", async ({
    page,
  }) => {
    const newCode = `CS399`;
    const newName = `Quantum Computing E2E`;

    // 1. Admin creates CS399 for Year 3 Sem 1 assigned to Dr. Hazem Mokhtar
    await loginWithCredentials(page, "ADMIN01", "Chi@2026");
    await page.goto("/admin/courses");
    await page.getByRole("button", { name: "Add Course" }).click();

    const modal = page.locator("div.fixed.inset-0");
    await modal.getByPlaceholder("CS350").fill(newCode);
    await modal.locator('input[type="text"]').nth(1).fill(newName);
    await modal.locator("select").nth(0).selectOption("3"); // Year 3
    await modal.locator("select").nth(1).selectOption("1"); // Sem 1
    // Assign Dr. Hazem Mokhtar
    const hazemOptionVal = await modal
      .locator("select")
      .nth(2)
      .locator("option", { hasText: "Hazem Mokhtar" })
      .getAttribute("value");
    await modal.locator("select").nth(2).selectOption(hazemOptionVal!);
    await modal.getByRole("button", { name: "Save Course" }).click();

    await expect(page.getByText("Course created.")).toBeVisible();
    await expect(page.getByRole("cell", { name: newCode })).toBeVisible();
    await logoutFromHeader(page);

    // 2. Verify CS399 appears in Basmala's (Y3S1) registration list
    await loginWithCredentials(page, "basmala@example.com", "Chi@2026");
    await page.goto("/student/registration");
    await expect(page.getByRole("cell", { name: newCode })).toBeVisible();

    // Note current absences on Student dashboard
    await page.goto("/student");
    const absencesTextBefore = await page.getByText(/Recorded Absences/).textContent();
    const countBefore = parseInt(absencesTextBefore || "0", 10);
    await logoutFromHeader(page);

    // 3. Doctor marks Basmala ABSENT for CS333 today (unique date)
    await loginWithCredentials(page, "hazem.mokhtar@chi.edu.eg", "Chi@2026");
    await page.goto("/doctor/courses");
    await expect(page.locator("select").first().locator("option", { hasText: newCode })).toHaveCount(
      1
    );

    await page.goto("/doctor/attendance");
    await page.locator('input[type="date"]').fill("2026-12-20");
    const attCourseSelect = page.locator("select").first();
    const cs333Val = await attCourseSelect
      .locator("option", { hasText: "CS333" })
      .getAttribute("value");
    await attCourseSelect.selectOption(cs333Val!);

    const basmalaRow = page.locator("tr", { hasText: "2024030027" });
    await basmalaRow.locator("select").selectOption("ABSENT");
    await page.getByRole("button", { name: "Save Attendance" }).click();
    await expect(page.getByText("Attendance saved successfully.")).toBeVisible();
    await logoutFromHeader(page);

    // 4. Student dashboard KPI reflects the incremented absence count
    await loginWithCredentials(page, "basmala@example.com", "Chi@2026");
    await page.goto("/student");
    const absencesTextAfter = await page.getByText(/Recorded Absences/).textContent();
    const countAfter = parseInt(absencesTextAfter || "0", 10);
    expect(countAfter).toBe(countBefore + 1);
  });
});
