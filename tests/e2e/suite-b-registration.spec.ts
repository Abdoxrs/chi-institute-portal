import { expect, test } from "@playwright/test";
import { loginWithCredentials, logoutFromHeader } from "./helpers";

test.describe("Suite B: One-Time Locked Course Registration", () => {
  test("filters Y3S1 courses, tallies credits, locks permanently, and allows Admin unlock", async ({
    page,
  }) => {
    await loginWithCredentials(page, "basmala@example.com", "Chi@2026");
    await page.goto("/student/registration");

    // 1. Only Y3S1 courses appear (CS331, CS333, etc.), not CS101 or CS401
    await expect(page.getByRole("cell", { name: "CS331" })).toBeVisible();
    await expect(page.getByRole("cell", { name: "CS333" }).first()).toBeVisible();
    await expect(page.getByRole("cell", { name: "CS101" })).toHaveCount(0);
    await expect(page.getByRole("cell", { name: "CS401" })).toHaveCount(0);

    // 2. Initially 2 courses pre-selected (6 hrs) -> select CS331 (+3 hrs = 9 hrs)
    await expect(page.getByText("6 hrs").first()).toBeVisible();
    const cs331Row = page.locator("tr", { hasText: "CS331" }).first();
    await cs331Row.getByRole("button", { name: "Select" }).click();
    await expect(page.getByText("9 hrs").first()).toBeVisible();

    // 3. Confirm & Lock Registration
    await page.getByRole("button", { name: "Confirm & Lock Registration" }).click();
    await expect(page.getByText("Confirm & Lock Course Registration")).toBeVisible();
    await page.getByRole("button", { name: "Confirm & Lock Permanently" }).click();

    await expect(
      page.getByText(/Registration Permanently Locked for Third Year - First Semester/)
    ).toBeVisible();
    await expect(page.getByRole("button", { name: "Drop" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Select" })).toHaveCount(0);

    // 4. Verify registered courses appear in Lectures, Exams, Timetable while unselected CS337 does not
    await page.goto("/student/lectures");
    await expect(page.getByText("CS331")).toBeVisible();
    await expect(page.getByText("CS333")).toBeVisible();
    await expect(page.getByText("CS337")).toHaveCount(0);

    await page.goto("/student/timetable");
    await expect(page.getByText("CS331").first()).toBeVisible();
    await expect(page.getByText("CS337")).toHaveCount(0);

    await logoutFromHeader(page);

    // 5. Admin Unlock Override
    await loginWithCredentials(page, "ADMIN01", "Chi@2026");
    await page.goto("/admin/users");
    const basmalaRow = page.locator("tr", { hasText: "2024030027" });
    await expect(basmalaRow.getByText("Locked")).toBeVisible();
    await basmalaRow.getByRole("button", { name: "Unlock" }).click();
    await expect(basmalaRow.getByText("Unlocked")).toBeVisible();
    await logoutFromHeader(page);

    // 6. Verify Basmala can modify courses again
    await loginWithCredentials(page, "basmala@example.com", "Chi@2026");
    await page.goto("/student/registration");
    await expect(page.getByRole("button", { name: "Drop" }).first()).toBeVisible();
  });
});
