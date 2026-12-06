import { createHash, randomUUID } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/prisma";
import { checkRateLimit } from "@/lib/rate-limit";
import {
  calculateExamScore,
  parseStoredExamAnswers,
  parseStoredQuestionOptions,
  sanitizeExamAnswers,
} from "@/lib/exam-utils";
import { hasTimeOverlap, parseTimeRange, parseTimeToMinutes } from "@/lib/schedule-conflicts";
import { finalizeExpiredExamAttempts } from "@/lib/exam-maintenance";

const createdRateLimitKeys: string[] = [];

afterEach(async () => {
  if (createdRateLimitKeys.length) {
    await prisma.rateLimitBucket.deleteMany({ where: { key: { in: createdRateLimitKeys } } });
    createdRateLimitKeys.length = 0;
  }
});

describe("release hardening utilities", () => {
  it("enforces database-backed limits across requests without storing identifiers", async () => {
    const identifier = `rate-limit-test:${randomUUID()}`;
    const key = createHash("sha256").update(identifier).digest("hex");
    createdRateLimitKeys.push(key);

    expect(await checkRateLimit([identifier], { limit: 2, windowMs: 60_000 })).toMatchObject({
      allowed: true,
    });
    expect(await checkRateLimit([identifier], { limit: 2, windowMs: 60_000 })).toMatchObject({
      allowed: true,
    });
    expect(await checkRateLimit([identifier], { limit: 2, windowMs: 60_000 })).toMatchObject({
      allowed: false,
    });
    expect(await prisma.rateLimitBucket.findUnique({ where: { key } })).toMatchObject({ count: 3 });
  });

  it("parses clock formats and detects only actual overlapping intervals", () => {
    expect(parseTimeToMinutes("12:00 AM")).toBe(0);
    expect(parseTimeToMinutes("12:00 PM")).toBe(720);
    expect(parseTimeToMinutes("13:30")).toBe(810);
    expect(parseTimeRange("10:00 AM - 12:00 PM")).toEqual({ start: 600, end: 720 });
    expect(hasTimeOverlap(540, 660, 600, 720)).toBe(true);
    expect(hasTimeOverlap(540, 600, 600, 660)).toBe(false);
    expect(parseTimeRange("12:00 PM - 10:00 AM")).toBeNull();
  });

  it("sanitizes persisted answers and recovers gracefully from malformed exam JSON", () => {
    const questions = [
      { id: "q1", correctOptionIndex: 1, marks: 5, optionCount: 2 },
      { id: "q2", correctOptionIndex: 0, marks: 2, optionCount: 2 },
    ];
    const answers = sanitizeExamAnswers(
      { q1: 1, q2: 8, other: 0, invalid: "1" },
      questions
    );
    expect(answers).toEqual({ q1: 1 });
    expect(calculateExamScore(questions, answers)).toBe(5);
    expect(parseStoredExamAnswers('{"q1":1}')).toEqual({ q1: 1 });
    expect(parseStoredQuestionOptions('["True","False"]')).toEqual(["True", "False"]);

    const errorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(parseStoredExamAnswers("{bad")).toEqual({});
    expect(parseStoredQuestionOptions('{"not":"options"}')).toEqual([]);
    expect(errorSpy).toHaveBeenCalledTimes(2);
    errorSpy.mockRestore();
  });

  it("reconciles an expired in-progress attempt using only persisted answers", async () => {
    const exams = await prisma.exam.findMany({
      include: { course: { include: { enrollments: true } }, questions: true },
    });
    let candidate:
      | {
          exam: (typeof exams)[number];
          enrollment: (typeof exams)[number]["course"]["enrollments"][number];
        }
      | undefined;

    for (const exam of exams) {
      for (const enrollment of exam.course.enrollments) {
        const existing = await prisma.examAttempt.findUnique({
          where: {
            examId_studentId: { examId: exam.id, studentId: enrollment.studentId },
          },
        });
        if (!existing) {
          candidate = { exam, enrollment };
          break;
        }
      }
      if (candidate) break;
    }
    expect(candidate).toBeDefined();
    if (!candidate) return;

    const { exam, enrollment } = candidate;
    const attempt = await prisma.examAttempt.create({
      data: {
        examId: exam.id,
        studentId: enrollment.studentId,
        startedAt: new Date(Date.now() - 8 * 60 * 60 * 1000),
        status: "IN_PROGRESS",
        maxScore: exam.totalMarks,
        answersJson: JSON.stringify({ invalidQuestionId: 0 }),
      },
    });

    try {
      expect(await finalizeExpiredExamAttempts()).toBe(1);
      const finalizedAttempt = await prisma.examAttempt.findUniqueOrThrow({
        where: { id: attempt.id },
      });
      expect(finalizedAttempt.status).toBe("AUTO_SUBMITTED");
      expect(finalizedAttempt.score).toBe(0);
    } finally {
      await prisma.examAttempt.delete({ where: { id: attempt.id } });
      await prisma.enrollment.update({
        where: { id: enrollment.id },
        data: {
          sheetScore: enrollment.sheetScore,
          midtermScore: enrollment.midtermScore,
          finalExamScore: enrollment.finalExamScore,
          totalScore: enrollment.totalScore,
          letterGrade: enrollment.letterGrade,
          status: enrollment.status,
        },
      });
    }
  });

  it("hashes reset tokens at rest, consumes them once, and increments session versions", async () => {
    const { POST: requestReset } = await import("@/app/api/auth/forgot-password/route");
    const { POST: resetPassword } = await import("@/app/api/auth/reset-password/route");
    const user = await prisma.user.findUniqueOrThrow({ where: { academicId: "ADMIN01" } });
    const originalPasswordHash = user.passwordHash;
    const originalSessionVersion = user.sessionVersion;
    const clientIp = randomUUID();
    let tokenHash: string | null = null;
    let resetToken = "";

    try {
      const requestResponse = await requestReset(
        new Request("http://localhost/api/auth/forgot-password", {
          method: "POST",
          headers: { "content-type": "application/json", "x-real-ip": clientIp },
          body: JSON.stringify({ email: user.email }),
        })
      );
      expect(requestResponse.status).toBe(200);
      const requestBody = (await requestResponse.json()) as { demoResetUrl: string };
      resetToken = new URL(requestBody.demoResetUrl, "http://localhost").searchParams.get("token")!;
      tokenHash = createHash("sha256").update(resetToken).digest("hex");
      const stored = await prisma.passwordResetToken.findUniqueOrThrow({ where: { tokenHash } });
      expect(stored.tokenHash).not.toBe(resetToken);

      const resetResponse = await resetPassword(
        new Request("http://localhost/api/auth/reset-password", {
          method: "POST",
          headers: { "content-type": "application/json", "x-real-ip": clientIp },
          body: JSON.stringify({ token: resetToken, newPassword: "ResetPass123" }),
        })
      );
      expect(resetResponse.status).toBe(200);
      expect(
        (await prisma.user.findUniqueOrThrow({ where: { id: user.id } })).sessionVersion
      ).toBe(originalSessionVersion + 1);

      const replayResponse = await resetPassword(
        new Request("http://localhost/api/auth/reset-password", {
          method: "POST",
          headers: { "content-type": "application/json", "x-real-ip": clientIp },
          body: JSON.stringify({ token: resetToken, newPassword: "ReplayPass123" }),
        })
      );
      expect(replayResponse.status).toBe(400);
    } finally {
      await prisma.passwordResetToken.deleteMany({ where: { userId: user.id } });
      await prisma.user.update({
        where: { id: user.id },
        data: {
          passwordHash: originalPasswordHash,
          sessionVersion: originalSessionVersion + 2,
        },
      });
      const rateLimitIdentifiers = [
        `reset-email:${user.email.toLowerCase()}`,
        `reset-ip:${clientIp}`,
        `reset-confirm-ip:${clientIp}`,
        ...(tokenHash ? [`reset-token:${tokenHash}`] : []),
      ];
      await prisma.rateLimitBucket.deleteMany({
        where: {
          key: {
            in: rateLimitIdentifiers.map((identifier) =>
              createHash("sha256").update(identifier).digest("hex")
            ),
          },
        },
      });
    }
  });
});
