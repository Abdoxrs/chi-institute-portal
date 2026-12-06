import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { AdminCoursesClient, type AdminCourseRow } from "@/components/admin/courses-client";

export const dynamic = "force-dynamic";

export default async function AdminCoursesPage() {
  await requireRole(["ADMIN"]);

  const [courses, doctors] = await Promise.all([
    prisma.course.findMany({
      include: {
        doctor: { select: { name: true } },
        _count: { select: { enrollments: true } },
      },
      orderBy: [{ academicYear: "asc" }, { semesterNumber: "asc" }, { code: "asc" }],
    }),
    prisma.user.findMany({
      where: { role: "DOCTOR" },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
  ]);

  const rows: AdminCourseRow[] = courses.map((c) => ({
    id: c.id,
    code: c.code,
    name: c.name,
    description: c.description,
    creditHours: c.creditHours,
    academicYear: c.academicYear,
    semesterNumber: c.semesterNumber,
    doctorId: c.doctorId,
    doctorName: c.doctor.name,
    enrolledCount: c._count.enrollments,
  }));

  return <AdminCoursesClient courses={rows} doctors={doctors} />;
}
