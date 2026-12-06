import { describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import {
  changePasswordSchema,
  courseAdminSchema,
  createExamSchema,
  gradeSubmissionSchema,
} from "@/lib/validation";

describe("Business Rules, Registration Locks, Exams & Validation", () => {
  it("seeds 35 CS courses across Years 1-4 and 6 online exams", async () => {
    const courseCount = await prisma.course.count();
    const examCount = await prisma.exam.count();
    expect(courseCount).toBe(35);
    expect(examCount).toBe(6);
  });

  it("configures Basmala (Y3S1) unlocked with 2 pre-selected courses and Omar (Y2S1) locked", async () => {
    const basmala = await prisma.user.findUnique({
      where: { academicId: "2024030027" },
      include: { registrationLocks: true, enrollments: true },
    });
    const basmalaLock = basmala?.registrationLocks.find(
      (l) => l.academicYear === 3 && l.semesterNumber === 1
    );
    expect(basmalaLock?.isLocked).toBe(false);
    expect(
      basmala?.enrollments.filter((e) => e.academicYear === 3 && e.semesterNumber === 1)
    ).toHaveLength(2);

    const omar = await prisma.user.findUnique({
      where: { academicId: "2025020015" },
      include: { registrationLocks: true },
    });
    const omarLock = omar?.registrationLocks.find(
      (l) => l.academicYear === 2 && l.semesterNumber === 1
    );
    expect(omarLock?.isLocked).toBe(true);
  });

  it("enforces Zod validation on exam builder, grading, password change, and course creation", () => {
    expect(
      createExamSchema.safeParse({
        courseId: "c1",
        title: "Quiz 1",
        durationMinutes: 10,
        startAt: "2026-12-06T00:00",
        deadlineAt: "2026-12-10T00:00",
        countsTowardGrade: "MIDTERM",
        questions: [],
      }).success
    ).toBe(false);

    expect(
      gradeSubmissionSchema.safeParse({ submissionId: "s1", grade: 25 }).success
    ).toBe(false);
    expect(
      gradeSubmissionSchema.safeParse({ submissionId: "s1", grade: 19, feedback: "Good" }).success
    ).toBe(true);

    expect(
      changePasswordSchema.safeParse({ currentPassword: "Chi@2026", newPassword: "weak" }).success
    ).toBe(false);

    expect(
      courseAdminSchema.safeParse({
        code: "cs499",
        name: "Special Topics in AI",
        creditHours: 3,
        academicYear: 4,
        semesterNumber: 2,
        doctorId: "d1",
      }).success
    ).toBe(true);
  });
});
