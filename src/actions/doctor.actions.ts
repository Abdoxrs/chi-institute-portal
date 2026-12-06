"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { calculateGradeInfo } from "@/lib/gpa";
import { removeUnreferencedUpload } from "@/lib/upload-files";
import {
  announcementSchema,
  attendanceBatchSchema,
  createExamSchema,
  enrollmentScoresSchema,
  gradeSubmissionSchema,
  materialSchema,
} from "@/lib/validation";

async function assertDoctorOwnsCourse(doctorId: string, courseId: string) {
  const course = await prisma.course.findFirst({
    where: { id: courseId, doctorId },
  });
  if (!course) {
    throw new Error("You do not have permission to manage this course.");
  }
  return course;
}

export async function addMaterialAction(input: z.infer<typeof materialSchema>) {
  const user = await requireRole(["DOCTOR"]);
  const parsed = materialSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid material" };

  try {
    await assertDoctorOwnsCourse(user.id, parsed.data.courseId);
  } catch (e) {
    return { error: (e as Error).message };
  }

  await prisma.courseMaterial.create({
    data: {
      courseId: parsed.data.courseId,
      type: parsed.data.type,
      title: parsed.data.title,
      fileName: parsed.data.fileName,
      fileUrl: parsed.data.fileUrl,
      fileSize: parsed.data.fileSize,
      uploadedById: user.id,
    },
  });

  revalidatePath("/doctor/courses");
  revalidatePath("/student/lectures");
  return { success: `${parsed.data.type === "LECTURE" ? "Lecture" : "Sheet"} uploaded.` };
}

export async function deleteMaterialAction(materialId: string) {
  const user = await requireRole(["DOCTOR"]);
  const mat = await prisma.courseMaterial.findUnique({
    where: { id: materialId },
    include: { course: true, _count: { select: { submissions: true } } },
  });
  if (!mat || mat.course.doctorId !== user.id) {
    return { error: "Material not found or unauthorized" };
  }
  if (mat._count.submissions > 0) {
    return {
      error: "This material already has student submissions and cannot be deleted.",
    };
  }

  await prisma.courseMaterial.delete({ where: { id: materialId } });
  await removeUnreferencedUpload(mat.fileUrl);
  revalidatePath("/doctor/courses");
  revalidatePath("/student/lectures");
  return { success: "Material deleted." };
}

export async function postAnnouncementAction(input: z.infer<typeof announcementSchema>) {
  const user = await requireRole(["DOCTOR"]);
  const parsed = announcementSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid announcement" };

  try {
    await assertDoctorOwnsCourse(user.id, parsed.data.courseId);
  } catch (e) {
    return { error: (e as Error).message };
  }

  await prisma.courseAnnouncement.create({
    data: {
      courseId: parsed.data.courseId,
      authorId: user.id,
      title: parsed.data.title,
      content: parsed.data.content,
    },
  });

  revalidatePath("/doctor/courses");
  revalidatePath("/student");
  return { success: "Announcement posted to enrolled students." };
}

export async function gradeSheetSubmissionAction(input: z.infer<typeof gradeSubmissionSchema>) {
  const user = await requireRole(["DOCTOR"]);
  const parsed = gradeSubmissionSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid grade" };

  const submission = await prisma.sheetSubmission.findUnique({
    where: { id: parsed.data.submissionId },
    include: { course: true },
  });
  if (!submission || submission.course.doctorId !== user.id) {
    return { error: "Submission not found or unauthorized" };
  }
  if (parsed.data.grade > submission.maxGrade) {
    return { error: `Grade cannot exceed the maximum of ${submission.maxGrade}.` };
  }

  await prisma.sheetSubmission.update({
    where: { id: submission.id },
    data: {
      status: "GRADED",
      grade: parsed.data.grade,
      feedback: parsed.data.feedback || null,
      gradedAt: new Date(),
      gradedById: user.id,
    },
  });

  // Sync sheetScore to Enrollment
  const enrollment = await prisma.enrollment.findUnique({
    where: {
      studentId_courseId: {
        studentId: submission.studentId,
        courseId: submission.courseId,
      },
    },
  });

  if (enrollment) {
    const sheetScore = parsed.data.grade;
    let totalScore = enrollment.totalScore;
    let letterGrade = enrollment.letterGrade;
    let status = enrollment.status;
    if (enrollment.midtermScore !== null && enrollment.finalExamScore !== null) {
      totalScore = Number((sheetScore + enrollment.midtermScore + enrollment.finalExamScore).toFixed(1));
      const info = calculateGradeInfo(totalScore);
      letterGrade = info.letter;
      status = info.passed ? "COMPLETED" : "FAILED";
    }
    await prisma.enrollment.update({
      where: { id: enrollment.id },
      data: { sheetScore, totalScore, letterGrade, status },
    });
  }

  revalidatePath("/doctor/grading");
  revalidatePath("/doctor");
  revalidatePath("/student/lectures");
  revalidatePath("/student/results");
  revalidatePath("/student");
  return { success: "Sheet grade and feedback saved." };
}

export async function updateEnrollmentScoresAction(input: z.infer<typeof enrollmentScoresSchema>) {
  const user = await requireRole(["DOCTOR"]);
  const parsed = enrollmentScoresSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid scores" };

  const enrollment = await prisma.enrollment.findUnique({
    where: { id: parsed.data.enrollmentId },
    include: { course: true },
  });
  if (!enrollment || enrollment.course.doctorId !== user.id) {
    return { error: "Enrollment not found or unauthorized" };
  }

  const { sheetScore, midtermScore, finalExamScore } = parsed.data;
  let totalScore: number | null = null;
  let letterGrade: string | null = null;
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

  revalidatePath("/doctor/grading");
  revalidatePath("/student/results");
  revalidatePath("/student");
  return { success: "Coursework & final grades updated." };
}

export async function createExamAction(input: z.infer<typeof createExamSchema>) {
  const user = await requireRole(["DOCTOR"]);
  const parsed = createExamSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid exam data" };

  try {
    await assertDoctorOwnsCourse(user.id, parsed.data.courseId);
  } catch (e) {
    return { error: (e as Error).message };
  }

  const startAt = new Date(parsed.data.startAt);
  const deadlineAt = new Date(parsed.data.deadlineAt);
  if (Number.isNaN(startAt.getTime()) || Number.isNaN(deadlineAt.getTime())) {
    return { error: "Invalid start or deadline date." };
  }
  if (deadlineAt <= startAt) {
    return { error: "Deadline must be after the start date." };
  }

  const totalMarks = parsed.data.questions.reduce((s, q) => s + q.marks, 0);

  await prisma.exam.create({
    data: {
      courseId: parsed.data.courseId,
      createdById: user.id,
      title: parsed.data.title,
      description: parsed.data.description || null,
      durationMinutes: parsed.data.durationMinutes,
      totalMarks,
      startAt,
      deadlineAt,
      countsTowardGrade: parsed.data.countsTowardGrade,
      isPublished: true,
      questions: {
        create: parsed.data.questions.map((q, idx) => ({
          type: q.type,
          prompt: q.prompt,
          optionsJson: JSON.stringify(q.options),
          correctOptionIndex: q.correctOptionIndex,
          marks: q.marks,
          orderIndex: idx,
        })),
      },
    },
  });

  revalidatePath("/doctor/exams");
  revalidatePath("/doctor");
  revalidatePath("/student/exams");
  revalidatePath("/student");
  return { success: "Online exam created and published." };
}

export async function deleteExamAction(examId: string) {
  const user = await requireRole(["DOCTOR"]);
  const exam = await prisma.exam.findUnique({
    where: { id: examId },
    include: { course: true },
  });
  if (!exam || exam.course.doctorId !== user.id) {
    return { error: "Exam not found or unauthorized" };
  }

  await prisma.exam.delete({ where: { id: examId } });
  revalidatePath("/doctor/exams");
  revalidatePath("/doctor");
  revalidatePath("/student/exams");
  revalidatePath("/student");
  return { success: "Exam deleted." };
}

export async function saveAttendanceBatchAction(input: z.infer<typeof attendanceBatchSchema>) {
  const user = await requireRole(["DOCTOR"]);
  const parsed = attendanceBatchSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Invalid attendance" };

  try {
    await assertDoctorOwnsCourse(user.id, parsed.data.courseId);
  } catch (e) {
    return { error: (e as Error).message };
  }

  const dateObj = new Date(parsed.data.date);
  if (Number.isNaN(dateObj.getTime())) {
    return { error: "Invalid attendance date." };
  }
  dateObj.setHours(0, 0, 0, 0);

  const studentIds = [...new Set(parsed.data.records.map((rec) => rec.studentId))];
  const enrolled = await prisma.enrollment.findMany({
    where: { courseId: parsed.data.courseId, studentId: { in: studentIds } },
    select: { studentId: true },
  });
  if (enrolled.length !== studentIds.length) {
    return { error: "One or more selected students are not enrolled in this course." };
  }

  await prisma.$transaction(
    parsed.data.records.map((rec) =>
      prisma.attendanceRecord.upsert({
        where: {
          courseId_studentId_date: {
            courseId: parsed.data.courseId,
            studentId: rec.studentId,
            date: dateObj,
          },
        },
        update: {
          status: rec.status,
          notes: rec.notes || null,
          recordedById: user.id,
        },
        create: {
          courseId: parsed.data.courseId,
          studentId: rec.studentId,
          date: dateObj,
          status: rec.status,
          notes: rec.notes || null,
          recordedById: user.id,
        },
      })
    )
  );

  revalidatePath("/doctor/attendance");
  revalidatePath("/doctor");
  revalidatePath("/student");
  return { success: "Attendance saved successfully." };
}
