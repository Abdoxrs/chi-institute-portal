import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import {
  DoctorAttendanceClient,
  type AttendanceCourseView,
} from "@/components/doctor/attendance-client";

export const dynamic = "force-dynamic";

export default async function DoctorAttendancePage() {
  const user = await requireRole(["DOCTOR"]);

  const courses = await prisma.course.findMany({
    where: { doctorId: user.id },
    include: {
      enrollments: {
        where: { status: "ENROLLED" },
        include: { student: { select: { id: true, name: true, academicId: true } } },
      },
      attendanceRecords: true,
    },
    orderBy: { code: "asc" },
  });

  const data: AttendanceCourseView[] = courses.map((c) => ({
    id: c.id,
    code: c.code,
    name: c.name,
    students: c.enrollments.map((e) => {
      const recs = c.attendanceRecords.filter((r) => r.studentId === e.studentId);
      return {
        studentId: e.studentId,
        name: e.student.name,
        academicId: e.student.academicId,
        presentCount: recs.filter((r) => r.status === "PRESENT" || r.status === "EXCUSED").length,
        absentCount: recs.filter((r) => r.status === "ABSENT").length,
      };
    }),
  }));

  return <DoctorAttendanceClient courses={data} />;
}
