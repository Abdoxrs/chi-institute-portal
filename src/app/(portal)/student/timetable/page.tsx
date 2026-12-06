import Link from "next/link";
import { CalendarDays, Clock, Lock, MapPin, User } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { getTermLabel } from "@/lib/gpa";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";

export const dynamic = "force-dynamic";

const DAYS_ORDER = ["Saturday", "Sunday", "Monday", "Tuesday", "Wednesday", "Thursday"];

export default async function StudentTimetablePage() {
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
          scheduleSlots: { orderBy: { startTime: "asc" } },
        },
      },
    },
  });

  if (enrollments.length === 0) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Weekly Timetable</h1>
          <p className="text-sm text-slate-500">
            {getTermLabel(profile.academicYear, profile.currentSemester)}
          </p>
        </div>
        <EmptyState
          icon={<Lock className="w-7 h-7" />}
          title="No Courses Registered Yet"
          description="Your personal weekly timetable is generated dynamically from your registered courses."
          action={
            <Link href="/student/registration">
              <Button>Go to Course Registration</Button>
            </Link>
          }
        />
      </div>
    );
  }

  const allSlots = enrollments.flatMap((e) =>
    e.course.scheduleSlots.map((slot) => ({
      ...slot,
      courseCode: e.course.code,
      courseName: e.course.name,
      doctorName: e.course.doctor.name,
    }))
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Weekly Timetable</h1>
        <p className="text-sm text-slate-500">
          {getTermLabel(profile.academicYear, profile.currentSemester)} • Dynamically synced with{" "}
          {enrollments.length} registered courses
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {DAYS_ORDER.map((day) => {
          const daySlots = allSlots
            .filter((s) => s.dayOfWeek === day)
            .sort((a, b) => a.startTime.localeCompare(b.startTime));

          return (
            <Card key={day} className="overflow-hidden">
              <CardHeader className="bg-slate-900 text-white py-3 px-5 flex flex-row items-center justify-between">
                <CardTitle className="text-white text-sm flex items-center gap-2">
                  <CalendarDays className="w-4 h-4 text-indigo-400" />
                  {day}
                </CardTitle>
                <span className="text-xs text-slate-400">{daySlots.length} sessions</span>
              </CardHeader>
              <CardContent className="p-4 space-y-3">
                {daySlots.length === 0 ? (
                  <p className="text-xs text-slate-400 py-4 text-center">No scheduled classes (Day Off)</p>
                ) : (
                  daySlots.map((slot) => (
                    <div
                      key={slot.id}
                      className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-indigo-600">{slot.courseCode}</span>
                        <Badge variant={slot.sessionType === "LAB" ? "emerald" : "sky"}>
                          {slot.sessionType}
                        </Badge>
                      </div>
                      <p className="text-sm font-bold text-slate-900">{slot.courseName}</p>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 pt-1">
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5 text-slate-400" />
                          {slot.startTime} - {slot.endTime}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 text-slate-400" />
                          {slot.room}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 inline-flex items-center gap-1">
                        <User className="w-3.5 h-3.5 text-slate-400" />
                        {slot.doctorName}
                      </p>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
