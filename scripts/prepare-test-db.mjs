import "dotenv/config";
import { execSync } from "node:child_process";

const connectionString = process.env.TEST_DATABASE_URL;
if (!connectionString) {
  throw new Error("Set TEST_DATABASE_URL to a disposable local PostgreSQL test database.");
}

const testUrl = new URL(connectionString);
const database = decodeURIComponent(testUrl.pathname.replace(/^\/+/, ""));
const localHosts = new Set(["localhost", "127.0.0.1", "::1"]);

if (!["postgres:", "postgresql:"].includes(testUrl.protocol) || !localHosts.has(testUrl.hostname)) {
  throw new Error("TEST_DATABASE_URL must point to a local PostgreSQL server.");
}
if (!/^[A-Za-z0-9_]+_test$/.test(database)) {
  throw new Error("TEST_DATABASE_URL database name must end with _test.");
}

const env = {
  ...process.env,
  DATABASE_URL: testUrl.toString(),
  DIRECT_URL: testUrl.toString(),
  SUPABASE_STORAGE_BUCKET:
    process.env.TEST_SUPABASE_STORAGE_BUCKET ?? "chi-portal-files-test",
  SKIP_DEMO_SAMPLE_UPLOAD: process.argv.includes("--skip-storage") ? "true" : "false",
};

console.log(`Preparing isolated PostgreSQL test database (${database})...`);
execSync("npx prisma db push --force-reset", { stdio: "inherit", env });
execSync("npx tsx prisma/seed.ts", { stdio: "inherit", env });
console.log(`Isolated ${database} is ready.`);
