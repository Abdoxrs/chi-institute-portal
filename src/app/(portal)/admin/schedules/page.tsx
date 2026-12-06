import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { AdminSchedulesClient } from "@/components/admin/schedules-client";

export const dynamic = "force-dynamic";

export default async function AdminSchedulesPage() {
  await requireRole(["ADMIN"]);

  const [courses, slots, finals] = await Promise.all([
    prisma.course.findMany({
      select: { id: true, code: true, name: true },
      orderBy: { code: "asc" },
    }),
    prisma.scheduleSlot.findMany({
      include: { course: { select: { code: true, name: true } } },
      orderBy: [{ academicYear: "asc" }, { dayOfWeek: "asc" }],
    }),
    prisma.finalExamSchedule.findMany({
      include: { course: { select: { code: true, name: true } } },
      orderBy: { examDate: "asc" },
    }),
  ]);

  return (
    <AdminSchedulesClient
      courses={courses}
      weeklySlots={slots.map((s) => ({
        id: s.id,
        courseCode: s.course.code,
        courseName: s.course.name,
        dayOfWeek: s.dayOfWeek,
        startTime: s.startTime,
        endTime: s.endTime,
        sessionType: s.sessionType,
        room: s.room,
        academicYear: s.academicYear,
        semesterNumber: s.semesterNumber,
      }))}
      finalExams={finals.map((f) => ({
        id: f.id,
        courseCode: f.course.code,
        courseName: f.course.name,
        examDate: f.examDate.toISOString(),
        timeSlot: f.timeSlot,
        hall: f.hall,
      }))}
    />
  );
}
