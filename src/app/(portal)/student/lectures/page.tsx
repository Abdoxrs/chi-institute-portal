import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import {
  LecturesClient,
  type StudentCourseMaterials,
} from "@/components/student/lectures-client";

export const dynamic = "force-dynamic";

export default async function StudentLecturesPage() {
  const user = await requireRole(["STUDENT"]);
  const profile = user.studentProfile!;

  const enrollments = await prisma.enrollment.findMany({
    where: {
      studentId: user.id,
      academicYear: profile.academicYear,
      semesterNumber: profile.currentSemester,
    },
    include: {
      course: {
        include: {
          doctor: { select: { name: true } },
          materials: {
            include: {
              submissions: {
                where: { studentId: user.id },
              },
            },
            orderBy: { createdAt: "asc" },
          },
        },
      },
    },
    orderBy: { course: { code: "asc" } },
  });

  const courses: StudentCourseMaterials[] = enrollments.map((e) => ({
    courseId: e.course.id,
    code: e.course.code,
    name: e.course.name,
    doctorName: e.course.doctor.name,
    materials: e.course.materials.map((m) => {
      const sub = m.submissions[0] ?? null;
      return {
        id: m.id,
        type: m.type,
        title: m.title,
        fileName: m.fileName,
        fileUrl: m.fileUrl,
        submission: sub
          ? {
              id: sub.id,
              fileName: sub.fileName,
              fileUrl: sub.fileUrl,
              status: sub.status,
              grade: sub.grade,
              maxGrade: sub.maxGrade,
              feedback: sub.feedback,
              submittedAt: sub.submittedAt.toISOString(),
            }
          : null,
      };
    }),
  }));

  return <LecturesClient courses={courses} />;
}
