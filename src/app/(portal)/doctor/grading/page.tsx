import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import {
  DoctorGradingClient,
  type GradingCourseView,
} from "@/components/doctor/grading-client";

export const dynamic = "force-dynamic";

export default async function DoctorGradingPage() {
  const user = await requireRole(["DOCTOR"]);

  const courses = await prisma.course.findMany({
    where: { doctorId: user.id },
    include: {
      sheetSubmissions: {
        include: {
          student: { select: { name: true, academicId: true } },
          material: { select: { title: true } },
        },
        orderBy: { submittedAt: "desc" },
      },
      enrollments: {
        include: {
          student: { select: { name: true, academicId: true } },
        },
        orderBy: { student: { academicId: "asc" } },
      },
    },
    orderBy: [{ academicYear: "asc" }, { code: "asc" }],
  });

  const data: GradingCourseView[] = courses.map((c) => ({
    id: c.id,
    code: c.code,
    name: c.name,
    submissions: c.sheetSubmissions.map((s) => ({
      id: s.id,
      studentName: s.student.name,
      academicId: s.student.academicId,
      materialTitle: s.material.title,
      fileName: s.fileName,
      fileUrl: s.fileUrl,
      status: s.status,
      grade: s.grade,
      maxGrade: s.maxGrade,
      feedback: s.feedback,
      submittedAt: s.submittedAt.toISOString(),
    })),
    enrollments: c.enrollments.map((e) => ({
      id: e.id,
      studentName: e.student.name,
      academicId: e.student.academicId,
      sheetScore: e.sheetScore,
      midtermScore: e.midtermScore,
      finalExamScore: e.finalExamScore,
      totalScore: e.totalScore,
      letterGrade: e.letterGrade,
      status: e.status,
    })),
  }));

  return <DoctorGradingClient courses={data} />;
}
