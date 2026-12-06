import { expect, test } from "@playwright/test";
import { loginWithCredentials, logoutFromHeader } from "./helpers";

test.describe("Suite A: Authentication, RBAC & Profile Security", () => {
  test("redirects unauthenticated users to /login", async ({ page }) => {
    await page.goto("/student");
    await expect(page).toHaveURL(/\/login$/);

    await page.goto("/doctor");
    await expect(page).toHaveURL(/\/login$/);

    await page.goto("/admin");
    await expect(page).toHaveURL(/\/login$/);
  });

  test("blocks invalid credentials with a clear error message", async ({ page }) => {
    await page.goto("/login");
    await page.getByPlaceholder("e.g. 2024030027 or DOC-101").fill("2024030027");
    await page.getByPlaceholder("••••••••").fill("WrongPassword123");
    await page.getByRole("button", { name: "Login to Portal" }).click();

    await expect(page.getByText("Invalid Academic ID / Email or password")).toBeVisible();
    await expect(page).toHaveURL(/\/login$/);
  });

  test("logs in each role and enforces strict RBAC route boundaries", async ({ page }) => {
    // 1. Admin login + RBAC
    await loginWithCredentials(page, "ADMIN01", "Chi@2026");
    await expect(page).toHaveURL(/\/admin$/);
    await expect(page.getByText("Institute Admin Dashboard")).toBeVisible();
    await logoutFromHeader(page);

    // 2. Doctor login + RBAC
    await loginWithCredentials(page, "hazem.mokhtar@chi.edu.eg", "Chi@2026");
    await expect(page).toHaveURL(/\/doctor$/);
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/doctor$/);
    await page.goto("/student");
    await expect(page).toHaveURL(/\/doctor$/);
    await logoutFromHeader(page);

    // 3. Student login + RBAC
    await loginWithCredentials(page, "basmala@example.com", "Chi@2026");
    await expect(page).toHaveURL(/\/student$/);
    await page.goto("/doctor");
    await expect(page).toHaveURL(/\/student$/);
    await page.goto("/admin");
    await expect(page).toHaveURL(/\/student$/);
  });

  test("updates profile details and changes password via top-right Header Profile Menu", async ({
    page,
  }) => {
    await loginWithCredentials(page, "basmala@example.com", "Chi@2026");
    await expect(page).toHaveURL(/\/student$/);

    // Open Header Profile Menu -> My Profile
    await page.locator("header button").last().click();
    await page.getByRole("link", { name: "My Profile" }).click();
    await expect(page).toHaveURL(/\/profile$/);

    const phoneInput = page.getByPlaceholder("+20 100 000 0000");
    await phoneInput.fill("+20 109 555 4433");
    await page.getByRole("button", { name: "Save Changes" }).click();
    await expect(page.getByText("Profile updated successfully.")).toBeVisible();

    await page.reload();
    await expect(page.getByPlaceholder("+20 100 000 0000")).toHaveValue("+20 109 555 4433");

    // Password & Security tab
    await page.getByRole("button", { name: "Password & Security" }).click();

    const pwInputs = page.locator('input[type="password"]');
    // Wrong current password should fail
    await pwInputs.nth(0).fill("WrongCurr1");
    await pwInputs.nth(1).fill("NewPass99");
    await pwInputs.nth(2).fill("NewPass99");
    await page.getByRole("button", { name: "Update Password" }).click();
    await expect(page.getByText("Current password is incorrect.")).toBeVisible();

    // Valid password change
    await pwInputs.nth(0).fill("Chi@2026");
    await pwInputs.nth(1).fill("NewPass99");
    await pwInputs.nth(2).fill("NewPass99");
    await page.getByRole("button", { name: "Update Password" }).click();
    await expect(page.getByText("Password changed successfully.")).toBeVisible();

    await logoutFromHeader(page);

    // Old password fails
    await page.getByPlaceholder("e.g. 2024030027 or DOC-101").fill("basmala@example.com");
    await page.getByPlaceholder("••••••••").fill("Chi@2026");
    await page.getByRole("button", { name: "Login to Portal" }).click();
    await expect(page.getByText("Invalid Academic ID / Email or password")).toBeVisible();

    // New password succeeds
    await loginWithCredentials(page, "basmala@example.com", "NewPass99");
    await expect(page).toHaveURL(/\/student$/);

    // Restore original demo password Chi@2026 for subsequent test suites
    await page.goto("/profile?tab=security");
    const restoreInputs = page.locator('input[type="password"]');
    await restoreInputs.nth(0).fill("NewPass99");
    await restoreInputs.nth(1).fill("Chi@2026");
    await restoreInputs.nth(2).fill("Chi@2026");
    await page.getByRole("button", { name: "Update Password" }).click();
    await expect(page.getByText("Password changed successfully.")).toBeVisible();
  });
});
