import "dotenv/config";
import { execSync } from "node:child_process";
import mariadb from "mariadb";

const testUrl = new URL(
  process.env.TEST_DATABASE_URL || "mysql://root@localhost:3306/chi_institute_portal_test"
);
const localHosts = new Set(["localhost", "127.0.0.1", "::1"]);
const database = decodeURIComponent(testUrl.pathname.replace(/^\/+/, ""));

if (testUrl.protocol !== "mysql:" || !localHosts.has(testUrl.hostname)) {
  throw new Error("TEST_DATABASE_URL must point to a local MySQL server.");
}
if (!/^[A-Za-z0-9_]+_test$/.test(database)) {
  throw new Error("TEST_DATABASE_URL database name must end with _test.");
}

const connection = await mariadb.createConnection({
  host: testUrl.hostname,
  port: Number(testUrl.port || 3306),
  user: decodeURIComponent(testUrl.username),
  password: decodeURIComponent(testUrl.password),
});

try {
  await connection.query(
    `CREATE DATABASE IF NOT EXISTS \`${database}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
  );
} finally {
  await connection.end();
}

const env = { ...process.env, DATABASE_URL: testUrl.toString() };

console.log(`Preparing isolated MySQL test database (${database})...`);
execSync("npx prisma db push --force-reset", { stdio: "inherit", env });
execSync("npx tsx prisma/seed.ts", { stdio: "inherit", env });
console.log(`Isolated ${database} is ready.`);
