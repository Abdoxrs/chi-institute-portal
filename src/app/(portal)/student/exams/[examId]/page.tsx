import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { ExamRunnerClient } from "@/components/student/exam-runner-client";

export const dynamic = "force-dynamic";

export default async function StudentExamRunnerPage({
  params,
}: {
  params: Promise<{ examId: string }>;
}) {
  const user = await requireRole(["STUDENT"]);
  const { examId } = await params;

  const exam = await prisma.exam.findUnique({
    where: { id: examId },
    include: {
      course: true,
      questions: { orderBy: { orderIndex: "asc" } },
      attempts: { where: { studentId: user.id } },
    },
  });

  if (!exam || !exam.isPublished) {
    notFound();
  }

  const enrollment = await prisma.enrollment.findUnique({
    where: { studentId_courseId: { studentId: user.id, courseId: exam.courseId } },
  });
  if (!enrollment) {
    notFound();
  }

  const attempt = exam.attempts[0] ?? null;
  const isCompleted = Boolean(attempt && attempt.status !== "IN_PROGRESS");

  return (
    <ExamRunnerClient
      exam={{
        id: exam.id,
        title: exam.title,
        description: exam.description,
        courseCode: exam.course.code,
        courseName: exam.course.name,
        durationMinutes: exam.durationMinutes,
        totalMarks: exam.totalMarks,
        deadlineAt: exam.deadlineAt.toISOString(),
      }}
      attempt={
        attempt
          ? {
              id: attempt.id,
              startedAt: attempt.startedAt.toISOString(),
              submittedAt: attempt.submittedAt ? attempt.submittedAt.toISOString() : null,
              status: attempt.status,
              score: attempt.score,
              answers: JSON.parse(attempt.answersJson || "{}"),
            }
          : null
      }
      questions={exam.questions.map((q) => ({
        id: q.id,
        type: q.type,
        prompt: q.prompt,
        options: JSON.parse(q.optionsJson) as string[],
        marks: q.marks,
        // Never leak correctOptionIndex to the client before submission
        ...(isCompleted ? { correctOptionIndex: q.correctOptionIndex } : {}),
      }))}
    />
  );
}
