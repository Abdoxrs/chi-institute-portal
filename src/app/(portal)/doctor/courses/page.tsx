import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import {
  DoctorCoursesClient,
  type DoctorCourseMaterialView,
} from "@/components/doctor/courses-client";

export const dynamic = "force-dynamic";

export default async function DoctorCoursesPage() {
  const user = await requireRole(["DOCTOR"]);

  const courses = await prisma.course.findMany({
    where: { doctorId: user.id },
    include: {
      enrollments: { where: { status: "ENROLLED" }, select: { id: true } },
      materials: { orderBy: { createdAt: "desc" } },
      announcements: { orderBy: { createdAt: "desc" } },
    },
    orderBy: [{ academicYear: "asc" }, { code: "asc" }],
  });

  const data: DoctorCourseMaterialView[] = courses.map((c) => ({
    id: c.id,
    code: c.code,
    name: c.name,
    academicYear: c.academicYear,
    semesterNumber: c.semesterNumber,
    enrolledCount: c.enrollments.length,
    materials: c.materials.map((m) => ({
      id: m.id,
      type: m.type,
      title: m.title,
      fileName: m.fileName,
      fileUrl: m.fileUrl,
    })),
    announcements: c.announcements.map((a) => ({
      id: a.id,
      title: a.title,
      content: a.content,
      createdAt: a.createdAt.toISOString(),
    })),
  }));

  return <DoctorCoursesClient courses={data} />;
}
