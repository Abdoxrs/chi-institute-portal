import { expect, type Page } from "@playwright/test";

export async function loginWithCredentials(page: Page, identifier: string, password: string) {
  await page.goto("/login");
  await page.getByPlaceholder("e.g. 2024030027 or DOC-101").fill(identifier);
  await page.getByPlaceholder("••••••••").fill(password);
  await page.getByRole("button", { name: "Login to Portal" }).click();
  await expect(page).not.toHaveURL(/\/login$/);
}

export async function logoutFromHeader(page: Page) {
  await page.locator("header button").last().click();
  await page.getByRole("button", { name: "Logout" }).click();
  await expect(page).toHaveURL(/\/login$/);
}

export function createMinimalPdfBuffer(label = "E2E Test PDF"): Buffer {
  return Buffer.from(
    `%PDF-1.4\n1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] >>\nendobj\n%% ${label}\n%%EOF\n`,
    "utf8"
  );
}
