"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import {
  calculateExamScore,
  parseStoredExamAnswers,
  parseStoredQuestionOptions,
  sanitizeExamAnswers,
} from "@/lib/exam-utils";
import { syncExamScoreToEnrollment } from "@/lib/exam-maintenance";
import { removeUnreferencedUpload } from "@/lib/upload-files";
import { submitSheetSchema } from "@/lib/validation";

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
    // Never allow a completed/failed historical record to be dropped by a
    // registration toggle.
    if (existing.status !== "ENROLLED") {
      return { error: "This course is already part of your academic record and cannot be dropped." };
    }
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

export async function submitSheetAction(input: z.infer<typeof submitSheetSchema>) {
  const user = await requireRole(["STUDENT"]);
  const parsed = submitSheetSchema.safeParse(input);
  if (!parsed.success) {
    return { error: "Invalid submission payload" };
  }

  const cleanupNewUpload = () => removeUnreferencedUpload(parsed.data.fileUrl);
  const enrollment = await prisma.enrollment.findUnique({
    where: { studentId_courseId: { studentId: user.id, courseId: parsed.data.courseId } },
  });
  if (!enrollment) {
    await cleanupNewUpload();
    return { error: "You are not enrolled in this course." };
  }

  const material = await prisma.courseMaterial.findUnique({
    where: { id: parsed.data.materialId },
    select: { courseId: true, type: true },
  });
  if (!material || material.courseId !== parsed.data.courseId || material.type !== "SHEET") {
    await cleanupNewUpload();
    return { error: "The selected sheet does not belong to this course." };
  }

  const existing = await prisma.sheetSubmission.findUnique({
    where: { materialId_studentId: { materialId: parsed.data.materialId, studentId: user.id } },
  });

  if (existing && existing.status === "GRADED") {
    await cleanupNewUpload();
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
  if (existing && existing.fileUrl !== parsed.data.fileUrl) {
    await removeUnreferencedUpload(existing.fileUrl);
  }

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
    // Invalidate any prefetched/cached runner payload so the client sees the
    // in-progress attempt immediately after navigation.
    revalidatePath(`/student/exams/${examId}`);
    revalidatePath("/student/exams");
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

  revalidatePath(`/student/exams/${examId}`);
  revalidatePath("/student/exams");
  revalidatePath("/student");
  return { attemptId: attempt.id };
}

/**
 * Persist in-progress answers so a late/auto submission is graded from what
 * the student actually saved before the server-side hard stop.
 */
export async function saveExamProgressAction(input: {
  examId: string;
  answers: Record<string, number>;
}) {
  const user = await requireRole(["STUDENT"]);
  if (!input || typeof input.examId !== "string") {
    return { error: "Invalid exam." };
  }

  const exam = await prisma.exam.findUnique({
    where: { id: input.examId },
    select: {
      id: true,
      isPublished: true,
      durationMinutes: true,
      deadlineAt: true,
      questions: { select: { id: true, correctOptionIndex: true, marks: true, optionsJson: true } },
    },
  });
  if (!exam || !exam.isPublished) {
    return { error: "Exam not found." };
  }

  const attempt = await prisma.examAttempt.findUnique({
    where: { examId_studentId: { examId: exam.id, studentId: user.id } },
  });
  if (!attempt || attempt.status !== "IN_PROGRESS") {
    return { error: "Exam is not in progress." };
  }

  const hardEndMs = Math.min(
    attempt.startedAt.getTime() + exam.durationMinutes * 60 * 1000,
    exam.deadlineAt.getTime()
  );
  if (Date.now() > hardEndMs + 60 * 1000) {
    return { error: "The exam time limit has expired." };
  }

  const answers = sanitizeExamAnswers(
    input.answers,
    exam.questions.map((question) => ({
      ...question,
      optionCount: parseStoredQuestionOptions(question.optionsJson).length,
    }))
  );
  const updated = await prisma.examAttempt.updateMany({
    where: { id: attempt.id, status: "IN_PROGRESS" },
    data: { answersJson: JSON.stringify(answers) },
  });
  if (updated.count !== 1) return { error: "Exam is no longer in progress." };

  return { success: true };
}

export async function submitExamAttemptAction(input: {
  examId: string;
  answers: Record<string, number>;
  autoSubmitted?: boolean;
}) {
  const user = await requireRole(["STUDENT"]);

  if (!input || typeof input.examId !== "string") {
    return { error: "Invalid exam submission." };
  }

  const exam = await prisma.exam.findUnique({
    where: { id: input.examId },
    include: { questions: true },
  });
  if (!exam || !exam.isPublished) return { error: "Exam not found" };

  const attempt = await prisma.examAttempt.findUnique({
    where: { examId_studentId: { examId: exam.id, studentId: user.id } },
  });
  if (!attempt) return { error: "Exam attempt not initialized." };
  if (attempt.status !== "IN_PROGRESS") {
    return { error: "Exam has already been submitted." };
  }

  // Server-authoritative timing. The browser timer is a convenience only; the
  // hard stop is min(exam deadline, attempt start + duration) plus a short
  // grace window for network latency.
  const hardEndMs = Math.min(
    attempt.startedAt.getTime() + exam.durationMinutes * 60 * 1000,
    exam.deadlineAt.getTime()
  );
  const GRACE_MS = 60 * 1000;
  const isLate = Date.now() > hardEndMs + GRACE_MS;

  // If a submission arrives after the hard stop, ignore the answers supplied by
  // the client and grade only what was persisted with the attempt. This stops
  // students from extending their own time by editing the page.
  let answers: Record<string, number>;
  const gradedQuestions = exam.questions.map((question) => ({
    ...question,
    optionCount: parseStoredQuestionOptions(question.optionsJson).length,
  }));
  if (isLate) {
    answers = sanitizeExamAnswers(parseStoredExamAnswers(attempt.answersJson), gradedQuestions);
  } else {
    answers = sanitizeExamAnswers(input.answers, gradedQuestions);
  }

  const earnedScore = calculateExamScore(exam.questions, answers);

  const autoSubmitted = isLate || input.autoSubmitted === true;
  const submittedAt = new Date();
  const finalized = await prisma.$transaction(async (tx) => {
    const claim = await tx.examAttempt.updateMany({
      where: { id: attempt.id, status: "IN_PROGRESS" },
      data: {
        submittedAt,
        status: autoSubmitted ? "AUTO_SUBMITTED" : "SUBMITTED",
        score: earnedScore,
        answersJson: JSON.stringify(answers),
      },
    });
    if (claim.count !== 1) return false;
    await syncExamScoreToEnrollment(tx, user.id, exam, earnedScore);
    return true;
  });
  if (!finalized) return { error: "Exam has already been submitted." };

  revalidatePath(`/student/exams/${exam.id}`);
  revalidatePath("/student/exams");
  revalidatePath("/student/results");
  revalidatePath("/student");
  revalidatePath("/doctor/exams");
  revalidatePath("/doctor/grading");

  return {
    success: isLate
      ? "The time limit expired; your last saved answers were auto-submitted and graded."
      : autoSubmitted
      ? "Time expired! Exam auto-submitted and graded."
      : "Exam submitted and auto-graded!",
    score: earnedScore,
    maxScore: exam.totalMarks,
  };
}
