import "dotenv/config";
import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/e2e",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 45_000,
  expect: {
    timeout: 10_000,
  },
  use: {
    baseURL: "http://localhost:3005",
    trace: "on-first-retry",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: {
    command: "npx next start -p 3005",
    url: "http://localhost:3005/login",
    reuseExistingServer: false,
    timeout: 60_000,
    env: {
      ...process.env,
      DATABASE_URL:
        process.env.TEST_DATABASE_URL ??
        "postgresql://postgres:postgres@localhost:5432/chi_institute_portal_test?schema=public",
      AUTH_SECRET: "test-suite-signing-key-only-2026-chi-portal",
      SUPABASE_STORAGE_BUCKET:
        process.env.TEST_SUPABASE_STORAGE_BUCKET ?? "chi-portal-files-test",
    },
  },
});
