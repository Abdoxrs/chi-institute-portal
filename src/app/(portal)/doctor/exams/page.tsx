import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { DoctorExamsClient, type DoctorExamView } from "@/components/doctor/exams-client";

export const dynamic = "force-dynamic";

export default async function DoctorExamsPage() {
  const user = await requireRole(["DOCTOR"]);

  const courses = await prisma.course.findMany({
    where: { doctorId: user.id },
    select: { id: true, code: true, name: true },
    orderBy: { code: "asc" },
  });

  const exams = await prisma.exam.findMany({
    where: { course: { doctorId: user.id } },
    include: {
      course: { select: { code: true, name: true } },
      questions: { select: { id: true } },
      attempts: {
        include: { student: { select: { name: true, academicId: true } } },
        orderBy: { startedAt: "desc" },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  const examViews: DoctorExamView[] = exams.map((ex) => ({
    id: ex.id,
    courseId: ex.courseId,
    courseCode: ex.course.code,
    courseName: ex.course.name,
    title: ex.title,
    description: ex.description,
    durationMinutes: ex.durationMinutes,
    totalMarks: ex.totalMarks,
    startAt: ex.startAt.toISOString(),
    deadlineAt: ex.deadlineAt.toISOString(),
    countsTowardGrade: ex.countsTowardGrade,
    questionCount: ex.questions.length,
    attempts: ex.attempts.map((a) => ({
      id: a.id,
      studentName: a.student.name,
      academicId: a.student.academicId,
      status: a.status,
      score: a.score,
      maxScore: a.maxScore,
      submittedAt: a.submittedAt ? a.submittedAt.toISOString() : null,
    })),
  }));

  return <DoctorExamsClient courses={courses} exams={examViews} />;
}
