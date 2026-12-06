import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { getTermLabel } from "@/lib/gpa";
import {
  RegistrationClient,
  type RegistrationCourseItem,
} from "@/components/student/registration-client";

export const dynamic = "force-dynamic";

export default async function StudentRegistrationPage() {
  const user = await requireRole(["STUDENT"]);
  const profile = user.studentProfile!;

  const [termCourses, enrollments, lock] = await Promise.all([
    prisma.course.findMany({
      where: {
        academicYear: profile.academicYear,
        semesterNumber: profile.currentSemester,
      },
      include: {
        doctor: { select: { name: true } },
        scheduleSlots: true,
      },
      orderBy: { code: "asc" },
    }),
    prisma.enrollment.findMany({
      where: {
        studentId: user.id,
        academicYear: profile.academicYear,
        semesterNumber: profile.currentSemester,
      },
    }),
    prisma.semesterRegistrationLock.findUnique({
      where: {
        studentId_academicYear_semesterNumber: {
          studentId: user.id,
          academicYear: profile.academicYear,
          semesterNumber: profile.currentSemester,
        },
      },
    }),
  ]);

  const enrolledSet = new Set(enrollments.map((e) => e.courseId));

  const items: RegistrationCourseItem[] = termCourses.map((c) => ({
    id: c.id,
    code: c.code,
    name: c.name,
    creditHours: c.creditHours,
    doctorName: c.doctor.name,
    schedulePreview:
      c.scheduleSlots.length > 0
        ? c.scheduleSlots
            .map((s) => `${s.dayOfWeek.slice(0, 3)} ${s.startTime} (${s.sessionType})`)
            .join(" • ")
        : "TBA",
    isRegistered: enrolledSet.has(c.id),
  }));

  return (
    <RegistrationClient
      termLabel={getTermLabel(profile.academicYear, profile.currentSemester)}
      courses={items}
      isLocked={Boolean(lock?.isLocked)}
      lockedAt={lock?.lockedAt ? lock.lockedAt.toISOString() : null}
    />
  );
}
