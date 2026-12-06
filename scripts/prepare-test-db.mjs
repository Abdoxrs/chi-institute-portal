import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const testDbPath = path.join(root, "prisma", "test.db");
const testJournalPath = path.join(root, "prisma", "test.db-journal");

if (fs.existsSync(testDbPath)) fs.unlinkSync(testDbPath);
if (fs.existsSync(testJournalPath)) fs.unlinkSync(testJournalPath);

const env = {
  ...process.env,
  DATABASE_URL: "file:./test.db",
};

console.log("Preparing isolated SQLite test database (prisma/test.db)...");
execSync("npx prisma db push --force-reset --skip-generate", { stdio: "inherit", env });
execSync("npx tsx prisma/seed.ts", { stdio: "inherit", env });
console.log("Isolated test.db is ready.");
