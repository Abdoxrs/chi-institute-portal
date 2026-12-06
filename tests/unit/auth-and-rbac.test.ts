import { describe, expect, it } from "vitest";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { signSessionToken, verifySessionToken } from "@/lib/auth";

describe("Authentication, Seeded Accounts & JWT Verification", () => {
  it("contains strictly 14 scoped accounts (1 Admin, 5 Doctors, 8 Students)", async () => {
    const users = await prisma.user.findMany();
    expect(users).toHaveLength(14);
    expect(users.filter((u) => u.role === "ADMIN")).toHaveLength(1);
    expect(users.filter((u) => u.role === "DOCTOR")).toHaveLength(5);
    expect(users.filter((u) => u.role === "STUDENT")).toHaveLength(8);
  });

  it("verifies hashed passwords for seeded accounts", async () => {
    const basmala = await prisma.user.findUnique({ where: { academicId: "2024030027" } });
    expect(basmala).not.toBeNull();
    expect(basmala?.email).toBe("basmala@example.com");
    expect(await bcrypt.compare("Chi@2026", basmala!.passwordHash)).toBe(true);
    expect(await bcrypt.compare("WrongPass", basmala!.passwordHash)).toBe(false);
  });

  it("signs and verifies JWT session tokens with role payload", async () => {
    const token = await signSessionToken({
      sub: "user-123",
      role: "DOCTOR",
      academicId: "DOC-101",
      sessionVersion: 0,
    });
    const decoded = await verifySessionToken(token);
    expect(decoded).toEqual({
      sub: "user-123",
      role: "DOCTOR",
      academicId: "DOC-101",
      sessionVersion: 0,
    });

    const invalid = await verifySessionToken("tampered.jwt.token");
    expect(invalid).toBeNull();
  });
});
