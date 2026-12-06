"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { calculateGradeInfo } from "@/lib/gpa";

export async function toggleCourseRegistrationAction(courseId: string) {
  const user = await requireRole(["STUDENT"]);
  if (!user.studentProfile) return { error: "Student profile missing" };

  const { academicYear, currentSemester } = user.studentProfile;

  const lock = await prisma.semesterRegistrationLock.findUnique({
    where: {
      studentId_academicYear_semesterNumber: {
        studentId: user.id,
        academicYear,
        semesterNumber: currentSemester,
      },
    },
  });

  if (lock?.isLocked) {
    return { error: "Registration is permanently locked for this semester. Contact an Admin to unlock." };
  }

  const course = await prisma.course.findUnique({ where: { id: courseId } });
  if (!course || course.academicYear !== academicYear || course.semesterNumber !== currentSemester) {
    return { error: "Course is not available for your current semester." };
  }

  const existing = await prisma.enrollment.findUnique({
    where: { studentId_courseId: { studentId: user.id, courseId } },
  });

  if (existing) {
    await prisma.enrollment.delete({ where: { id: existing.id } });
  } else {
    await prisma.enrollment.create({
      data: {
        studentId: user.id,
        courseId,
        academicYear,
        semesterNumber: currentSemester,
        status: "ENROLLED",
      },
    });
  }

  revalidatePath("/student");
  revalidatePath("/student/registration");
  revalidatePath("/student/lectures");
  revalidatePath("/student/exams");
  revalidatePath("/student/timetable");
  revalidatePath("/student/results");
  return { success: existing ? "Course removed from selection." : "Course added to selection." };
}

export async function lockSemesterRegistrationAction() {
  const user = await requireRole(["STUDENT"]);
  if (!user.studentProfile) return { error: "Student profile missing" };

  const { academicYear, currentSemester } = user.studentProfile;

  const enrolledCount = await prisma.enrollment.count({
    where: {
      studentId: user.id,
      academicYear,
      semesterNumber: currentSemester,
    },
  });

  if (enrolledCount === 0) {
    return { error: "Select at least one course before confirming and locking registration." };
  }

  await prisma.semesterRegistrationLock.upsert({
    where: {
      studentId_academicYear_semesterNumber: {
        studentId: user.id,
        academicYear,
        semesterNumber: currentSemester,
      },
    },
    update: {
      isLocked: true,
      lockedAt: new Date(),
      unlockedByAdminId: null,
    },
    create: {
      studentId: user.id,
      academicYear,
      semesterNumber: currentSemester,
      isLocked: true,
      lockedAt: new Date(),
    },
  });

  revalidatePath("/student");
  revalidatePath("/student/registration");
  revalidatePath("/student/lectures");
  revalidatePath("/student/exams");
  revalidatePath("/student/timetable");
  return { success: "Course registration confirmed and permanently locked for this semester." };
}

const submitSheetSchema = z.object({
  materialId: z.string().min(1),
  courseId: z.string().min(1),
  fileName: z.string().min(1),
  fileUrl: z.string().min(1),
  fileSize: z.number().int().nonnegative(),
  notes: z.string().trim().max(500).optional(),
});

export async function submitSheetAction(input: z.infer<typeof submitSheetSchema>) {
  const user = await requireRole(["STUDENT"]);
  const parsed = submitSheetSchema.safeParse(input);
  if (!parsed.success) {
    return { error: "Invalid submission payload" };
  }

  const enrollment = await prisma.enrollment.findUnique({
    where: { studentId_courseId: { studentId: user.id, courseId: parsed.data.courseId } },
  });
  if (!enrollment) {
    return { error: "You are not enrolled in this course." };
  }

  const existing = await prisma.sheetSubmission.findUnique({
    where: { materialId_studentId: { materialId: parsed.data.materialId, studentId: user.id } },
  });

  if (existing && existing.status === "GRADED") {
    return { error: "This sheet has already been graded and cannot be re-uploaded." };
  }

  await prisma.sheetSubmission.upsert({
    where: { materialId_studentId: { materialId: parsed.data.materialId, studentId: user.id } },
    update: {
      fileName: parsed.data.fileName,
      fileUrl: parsed.data.fileUrl,
      fileSize: parsed.data.fileSize,
      notes: parsed.data.notes || null,
      submittedAt: new Date(),
    },
    create: {
      materialId: parsed.data.materialId,
      courseId: parsed.data.courseId,
      studentId: user.id,
      fileName: parsed.data.fileName,
      fileUrl: parsed.data.fileUrl,
      fileSize: parsed.data.fileSize,
      notes: parsed.data.notes || null,
      status: "SUBMITTED",
    },
  });

  revalidatePath("/student/lectures");
  revalidatePath("/student");
  revalidatePath("/doctor/grading");
  return { success: "Sheet solution uploaded successfully." };
}

export async function startExamAttemptAction(examId: string) {
  const user = await requireRole(["STUDENT"]);
  const exam = await prisma.exam.findUnique({
    where: { id: examId },
    include: { questions: true },
  });
  if (!exam || !exam.isPublished) {
    return { error: "Exam not found." };
  }

  const enrollment = await prisma.enrollment.findUnique({
    where: { studentId_courseId: { studentId: user.id, courseId: exam.courseId } },
  });
  if (!enrollment) {
    return { error: "You must be registered in this course to take its exam." };
  }

  const existing = await prisma.examAttempt.findUnique({
    where: { examId_studentId: { examId, studentId: user.id } },
  });
  if (existing) {
    return { attemptId: existing.id };
  }

  const now = new Date();
  if (now < exam.startAt) {
    return { error: "This exam has not started yet." };
  }
  if (now > exam.deadlineAt) {
    return { error: "The deadline for this exam has passed." };
  }

  const attempt = await prisma.examAttempt.create({
    data: {
      examId,
      studentId: user.id,
      startedAt: now,
      status: "IN_PROGRESS",
      maxScore: exam.totalMarks,
      answersJson: "{}",
    },
  });

  return { attemptId: attempt.id };
}

export async function submitExamAttemptAction(input: {
  examId: string;
  answers: Record<string, number>;
  autoSubmitted?: boolean;
}) {
  const user = await requireRole(["STUDENT"]);
  const exam = await prisma.exam.findUnique({
    where: { id: input.examId },
    include: { questions: true },
  });
  if (!exam) return { error: "Exam not found" };

  const attempt = await prisma.examAttempt.findUnique({
    where: { examId_studentId: { examId: exam.id, studentId: user.id } },
  });
  if (!attempt) return { error: "Exam attempt not initialized." };
  if (attempt.status !== "IN_PROGRESS") {
    return { error: "Exam has already been submitted." };
  }

  // Auto-grading engine
  let earnedScore = 0;
  for (const q of exam.questions) {
    const selected = input.answers[q.id];
    if (typeof selected === "number" && selected === q.correctOptionIndex) {
      earnedScore += q.marks;
    }
  }
  earnedScore = Number(earnedScore.toFixed(2));

  await prisma.examAttempt.update({
    where: { id: attempt.id },
    data: {
      submittedAt: new Date(),
      status: input.autoSubmitted ? "AUTO_SUBMITTED" : "SUBMITTED",
      score: earnedScore,
      answersJson: JSON.stringify(input.answers),
    },
  });

  // Sync score into Enrollment gradebook
  const enrollment = await prisma.enrollment.findUnique({
    where: { studentId_courseId: { studentId: user.id, courseId: exam.courseId } },
  });

  if (enrollment && exam.countsTowardGrade !== "NONE") {
    const ratio = exam.totalMarks > 0 ? earnedScore / exam.totalMarks : 0;
    const sheetScore = enrollment.sheetScore;
    let midtermScore = enrollment.midtermScore;
    let finalExamScore = enrollment.finalExamScore;

    if (exam.countsTowardGrade === "QUIZ" || exam.countsTowardGrade === "MIDTERM") {
      midtermScore = Number((ratio * 20).toFixed(1));
    } else if (exam.countsTowardGrade === "FINAL") {
      finalExamScore = Number((ratio * 60).toFixed(1));
    }

    let totalScore = enrollment.totalScore;
    let letterGrade = enrollment.letterGrade;
    let status = enrollment.status;

    if (sheetScore !== null && midtermScore !== null && finalExamScore !== null) {
      totalScore = Number((sheetScore + midtermScore + finalExamScore).toFixed(1));
      const info = calculateGradeInfo(totalScore);
      letterGrade = info.letter;
      status = info.passed ? "COMPLETED" : "FAILED";
    }

    await prisma.enrollment.update({
      where: { id: enrollment.id },
      data: {
        sheetScore,
        midtermScore,
        finalExamScore,
        totalScore,
        letterGrade,
        status,
      },
    });
  }

  revalidatePath(`/student/exams/${exam.id}`);
  revalidatePath("/student/exams");
  revalidatePath("/student/results");
  revalidatePath("/doctor/exams");
  revalidatePath("/doctor/grading");

  return {
    success: input.autoSubmitted
      ? "Time expired! Exam auto-submitted and graded."
      : "Exam submitted and auto-graded!",
    score: earnedScore,
    maxScore: exam.totalMarks,
  };
}
