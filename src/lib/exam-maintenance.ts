import { prisma } from "@/lib/prisma";
import { calculateGradeInfo } from "@/lib/gpa";
import {
  calculateExamScore,
  parseStoredExamAnswers,
  parseStoredQuestionOptions,
  sanitizeExamAnswers,
} from "@/lib/exam-utils";
import type { Prisma } from "../generated/prisma/client";

const SUBMISSION_GRACE_MS = 60 * 1000;
const MAX_EXAM_DURATION_MS = 240 * 60 * 1000;

export async function syncExamScoreToEnrollment(
  tx: Prisma.TransactionClient,
  studentId: string,
  exam: { courseId: string; countsTowardGrade: string; totalMarks: number },
  score: number
): Promise<void> {
  if (exam.countsTowardGrade === "NONE") return;
  const enrollment = await tx.enrollment.findUnique({
    where: { studentId_courseId: { studentId, courseId: exam.courseId } },
  });
  if (!enrollment) return;

  const ratio = exam.totalMarks > 0 ? score / exam.totalMarks : 0;
  const midtermScore =
    exam.countsTowardGrade === "QUIZ" || exam.countsTowardGrade === "MIDTERM"
      ? Number((ratio * 20).toFixed(1))
      : enrollment.midtermScore;
  const finalExamScore =
    exam.countsTowardGrade === "FINAL"
      ? Number((ratio * 60).toFixed(1))
      : enrollment.finalExamScore;
  let totalScore = enrollment.totalScore;
  let letterGrade = enrollment.letterGrade;
  let status = enrollment.status;

  if (
    enrollment.sheetScore !== null &&
    midtermScore !== null &&
    finalExamScore !== null
  ) {
    totalScore = Number((enrollment.sheetScore + midtermScore + finalExamScore).toFixed(1));
    const grade = calculateGradeInfo(totalScore);
    letterGrade = grade.letter;
    status = grade.passed ? "COMPLETED" : "FAILED";
  }

  await tx.enrollment.update({
    where: { id: enrollment.id },
    data: { midtermScore, finalExamScore, totalScore, letterGrade, status },
  });
}

export async function finalizeExpiredExamAttempts(now = new Date()): Promise<number> {
  const earliestCandidateStart = new Date(now.getTime() - MAX_EXAM_DURATION_MS - SUBMISSION_GRACE_MS);
  const attempts = await prisma.examAttempt.findMany({
    where: {
      status: "IN_PROGRESS",
      OR: [
        { startedAt: { lte: earliestCandidateStart } },
        { exam: { deadlineAt: { lte: now } } },
      ],
    },
    include: {
      exam: { include: { questions: true } },
    },
    orderBy: { startedAt: "asc" },
  });

  let finalizedCount = 0;
  for (const attempt of attempts) {
    const hardEndMs = Math.min(
      attempt.startedAt.getTime() + attempt.exam.durationMinutes * 60 * 1000,
      attempt.exam.deadlineAt.getTime()
    );
    if (now.getTime() <= hardEndMs + SUBMISSION_GRACE_MS) continue;

    const answers = sanitizeExamAnswers(
      parseStoredExamAnswers(attempt.answersJson),
      attempt.exam.questions.map((question) => ({
        ...question,
        optionCount: parseStoredQuestionOptions(question.optionsJson).length,
      }))
    );
    const score = calculateExamScore(attempt.exam.questions, answers);
    const finalized = await prisma.$transaction(async (tx) => {
      const claim = await tx.examAttempt.updateMany({
        where: { id: attempt.id, status: "IN_PROGRESS" },
        data: {
          submittedAt: now,
          status: "AUTO_SUBMITTED",
          score,
          answersJson: JSON.stringify(answers),
        },
      });
      if (claim.count !== 1) return false;

      await syncExamScoreToEnrollment(tx, attempt.studentId, attempt.exam, score);
      return true;
    });

    if (finalized) finalizedCount += 1;
  }
  return finalizedCount;
}
