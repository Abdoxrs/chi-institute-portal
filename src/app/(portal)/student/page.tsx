import Link from "next/link";
import { Award, Bell, BookOpen, CalendarClock, CheckCircle2, Clock, FileText, Lock } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { computeGpa, getTermLabel } from "@/lib/gpa";
import { formatDateTime } from "@/lib/utils";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { GpaTrendChart, type TermGpaPoint } from "@/components/charts/gpa-trend-chart";

export const dynamic = "force-dynamic";

export default async function StudentDashboardPage() {
  const user = await requireRole(["STUDENT"]);
  const profile = user.studentProfile!;

  const [allEnrollments, lock, submissions, attendanceRecords, announcements] = await Promise.all([
    prisma.enrollment.findMany({
      where: { studentId: user.id },
      include: {
        course: {
          include: {
            doctor: { select: { name: true } },
            materials: true,
            exams: { where: { isPublished: true } },
          },
        },
      },
      orderBy: [{ academicYear: "asc" }, { semesterNumber: "asc" }],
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
    prisma.sheetSubmission.findMany({
      where: { studentId: user.id },
    }),
    prisma.attendanceRecord.findMany({
      where: { studentId: user.id },
    }),
    prisma.courseAnnouncement.findMany({
      where: {
        course: {
          enrollments: { some: { studentId: user.id } },
        },
      },
      include: { course: { select: { code: true, name: true } }, author: { select: { name: true } } },
      orderBy: { createdAt: "desc" },
      take: 4,
    }),
  ]);

  const currentEnrollments = allEnrollments.filter(
    (e) => e.academicYear === profile.academicYear && e.semesterNumber === profile.currentSemester
  );

  const { gpa: cgpa, earnedCredits } = computeGpa(
    allEnrollments.map((e) => ({
      creditHours: e.course.creditHours,
      letterGrade: e.letterGrade,
      status: e.status,
    }))
  );

  // Build GPA trend per completed term
  const termMap = new Map<string, typeof allEnrollments>();
  for (const e of allEnrollments) {
    if (e.status === "ENROLLED") continue;
    const key = `Y${e.academicYear}S${e.semesterNumber}`;
    termMap.set(key, [...(termMap.get(key) ?? []), e]);
  }
  const gpaTrend: TermGpaPoint[] = Array.from(termMap.entries()).map(([term, list]) => ({
    term,
    gpa: computeGpa(
      list.map((e) => ({
        creditHours: e.course.creditHours,
        letterGrade: e.letterGrade,
        status: e.status,
      }))
    ).gpa,
  }));

  const totalAtt = attendanceRecords.length;
  const presentAtt = attendanceRecords.filter((a) => a.status === "PRESENT" || a.status === "EXCUSED").length;
  const attendancePct = totalAtt > 0 ? Math.round((presentAtt / totalAtt) * 100) : 100;

  const currentSheets = currentEnrollments.flatMap((e) =>
    e.course.materials.filter((m) => m.type === "SHEET")
  );
  const submittedSheetIds = new Set(submissions.map((s) => s.materialId));
  const pendingSheetsCount = currentSheets.filter((s) => !submittedSheetIds.has(s.id)).length;

  const now = new Date();
  const upcomingExams = currentEnrollments
    .flatMap((e) =>
      e.course.exams.map((ex) => ({ ...ex, courseCode: e.course.code, courseName: e.course.name }))
    )
    .filter((ex) => ex.deadlineAt >= now)
    .sort((a, b) => a.deadlineAt.getTime() - b.deadlineAt.getTime());

  const isLocked = Boolean(lock?.isLocked);

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
            Welcome, {user.name}
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            {getTermLabel(profile.academicYear, profile.currentSemester)} • ID:{" "}
            <span className="font-mono font-semibold text-slate-700">{user.academicId}</span>
          </p>
        </div>

        <div className="flex items-center gap-3">
          {isLocked ? (
            <Badge variant="emerald" className="px-3 py-1.5 text-xs gap-1.5">
              <Lock className="w-3.5 h-3.5" />
              Semester Registration Locked
            </Badge>
          ) : (
            <Link href="/student/registration">
              <Button variant="secondary" size="sm">
                Complete Course Registration →
              </Button>
            </Link>
          )}
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="border-l-4 border-l-indigo-600">
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Registered Courses
              </span>
              <BookOpen className="w-5 h-5 text-indigo-600" />
            </div>
            <p className="text-3xl font-bold text-slate-900 mt-2">{currentEnrollments.length}</p>
            <p className="text-xs text-slate-500 mt-1">
              {currentEnrollments.reduce((s, e) => s + e.course.creditHours, 0)} Credit Hours this term
            </p>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-emerald-600">
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Cumulative GPA
              </span>
              <Award className="w-5 h-5 text-emerald-600" />
            </div>
            <p className="text-3xl font-bold text-slate-900 mt-2">{cgpa.toFixed(2)}</p>
            <p className="text-xs text-slate-500 mt-1">{earnedCredits} Earned Credits</p>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-sky-600">
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Attendance Rate
              </span>
              <CheckCircle2 className="w-5 h-5 text-sky-600" />
            </div>
            <p className="text-3xl font-bold text-slate-900 mt-2">{attendancePct}%</p>
            <p className="text-xs text-slate-500 mt-1">
              {attendanceRecords.filter((a) => a.status === "ABSENT").length} Recorded Absences
            </p>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-amber-500">
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Pending Sheets
              </span>
              <Clock className="w-5 h-5 text-amber-500" />
            </div>
            <p className="text-3xl font-bold text-slate-900 mt-2">{pendingSheetsCount}</p>
            <Link
              href="/student/lectures"
              className="text-xs font-semibold text-indigo-600 hover:underline mt-1 inline-block"
            >
              View Lectures & Sheets →
            </Link>
          </CardContent>
        </Card>
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle>Academic Performance (Semester GPA Trend)</CardTitle>
          </CardHeader>
          <CardContent>
            <GpaTrendChart data={gpaTrend} />
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <CalendarClock className="w-4 h-4 text-indigo-600" />
              Upcoming Online Exams
            </CardTitle>
            <Link href="/student/exams" className="text-xs font-semibold text-indigo-600 hover:underline">
              View All
            </Link>
          </CardHeader>
          <CardContent className="space-y-3">
            {upcomingExams.length === 0 ? (
              <p className="text-sm text-slate-400 py-6 text-center">
                No active or upcoming online exams for your registered courses.
              </p>
            ) : (
              upcomingExams.slice(0, 4).map((ex) => {
                const isLive = ex.startAt <= now && ex.deadlineAt >= now;
                return (
                  <Link
                    key={ex.id}
                    href={`/student/exams/${ex.id}`}
                    className="block p-3.5 rounded-xl border border-slate-200 hover:border-indigo-400 hover:bg-indigo-50/30 transition"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-indigo-600">{ex.courseCode}</span>
                      <Badge variant={isLive ? "emerald" : "amber"}>
                        {isLive ? "Active Now" : "Upcoming"}
                      </Badge>
                    </div>
                    <p className="text-sm font-semibold text-slate-900 mt-1">{ex.title}</p>
                    <p className="text-xs text-slate-500 mt-1">
                      Deadline: {formatDateTime(ex.deadlineAt)} • {ex.durationMinutes} min
                    </p>
                  </Link>
                );
              })
            )}
          </CardContent>
        </Card>
      </div>

      {/* Announcements */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Bell className="w-4 h-4 text-indigo-600" />
            Recent Course Announcements
          </CardTitle>
        </CardHeader>
        <CardContent>
          {announcements.length === 0 ? (
            <div className="text-sm text-slate-400 py-4 flex items-center gap-2">
              <FileText className="w-4 h-4" />
              <span>Register for courses to receive instructor announcements.</span>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {announcements.map((a) => (
                <div key={a.id} className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <Badge variant="indigo">{a.course.code}</Badge>
                    <span className="text-xs text-slate-400">{formatDateTime(a.createdAt)}</span>
                  </div>
                  <h4 className="text-sm font-bold text-slate-900">{a.title}</h4>
                  <p className="text-xs text-slate-600 mt-1">{a.content}</p>
                  <p className="text-[11px] text-slate-400 mt-2">Posted by {a.author.name}</p>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
