import Link from "next/link";
import { BookOpen, CalendarDays, CheckSquare, FileCheck2, Users } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { formatDateTime } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const dynamic = "force-dynamic";

export default async function DoctorDashboardPage() {
  const user = await requireRole(["DOCTOR"]);

  const courses = await prisma.course.findMany({
    where: { doctorId: user.id },
    include: {
      enrollments: { where: { status: "ENROLLED" } },
      exams: { where: { isPublished: true } },
      scheduleSlots: true,
      sheetSubmissions: {
        include: {
          student: { select: { name: true, academicId: true } },
          material: { select: { title: true } },
        },
        orderBy: { submittedAt: "desc" },
      },
    },
    orderBy: [{ academicYear: "asc" }, { code: "asc" }],
  });

  const totalEnrolled = courses.reduce((acc, c) => acc + c.enrollments.length, 0);
  const allSubmissions = courses.flatMap((c) =>
    c.sheetSubmissions.map((s) => ({ ...s, courseCode: c.code }))
  );
  const pendingSubmissions = allSubmissions.filter((s) => s.status === "SUBMITTED");

  const now = new Date();
  const activeExamsCount = courses
    .flatMap((c) => c.exams)
    .filter((ex) => ex.startAt <= now && ex.deadlineAt >= now).length;

  const scheduleSlots = courses.flatMap((c) =>
    c.scheduleSlots.map((slot) => ({ ...slot, courseCode: c.code, courseName: c.name }))
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
            Welcome, {user.name}
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            {user.doctorProfile?.title ?? "Faculty Instructor"} • {user.academicId}
          </p>
        </div>
        <div className="flex gap-2">
          <Link href="/doctor/exams">
            <Button variant="secondary" size="sm">
              + Create Online Exam
            </Button>
          </Link>
          <Link href="/doctor/grading">
            <Button variant="primary" size="sm">
              Grade Submissions
            </Button>
          </Link>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="border-l-4 border-l-indigo-600">
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase text-slate-500">Assigned Courses</span>
              <BookOpen className="w-5 h-5 text-indigo-600" />
            </div>
            <p className="text-3xl font-bold text-slate-900 mt-2">{courses.length}</p>
            <p className="text-xs text-slate-500 mt-1">Across Years 1–4</p>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-emerald-600">
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase text-slate-500">Active Students</span>
              <Users className="w-5 h-5 text-emerald-600" />
            </div>
            <p className="text-3xl font-bold text-slate-900 mt-2">{totalEnrolled}</p>
            <p className="text-xs text-slate-500 mt-1">Currently enrolled</p>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-amber-500">
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase text-slate-500">Pending Sheets</span>
              <CheckSquare className="w-5 h-5 text-amber-500" />
            </div>
            <p className="text-3xl font-bold text-slate-900 mt-2">{pendingSubmissions.length}</p>
            <Link
              href="/doctor/grading"
              className="text-xs font-semibold text-indigo-600 hover:underline mt-1 inline-block"
            >
              Review now →
            </Link>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-sky-600">
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase text-slate-500">Active Exams</span>
              <FileCheck2 className="w-5 h-5 text-sky-600" />
            </div>
            <p className="text-3xl font-bold text-slate-900 mt-2">{activeExamsCount}</p>
            <p className="text-xs text-slate-500 mt-1">Auto-grading enabled</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-6">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="flex items-center gap-2">
              <CalendarDays className="w-4 h-4 text-indigo-600" />
              Teaching Schedule Preview
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5 max-h-80 overflow-y-auto">
            {scheduleSlots.slice(0, 8).map((slot) => (
              <div
                key={slot.id}
                className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-200 text-sm"
              >
                <div>
                  <span className="font-bold text-indigo-600 mr-2">{slot.courseCode}</span>
                  <span className="font-medium text-slate-800">{slot.courseName}</span>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {slot.dayOfWeek} • {slot.startTime}–{slot.endTime} • {slot.room}
                  </p>
                </div>
                <Badge variant={slot.sessionType === "LAB" ? "emerald" : "sky"}>
                  {slot.sessionType}
                </Badge>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card className="lg:col-span-6">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>Recent Student Sheet Submissions</CardTitle>
            <Link href="/doctor/grading" className="text-xs font-semibold text-indigo-600 hover:underline">
              Open Grading Center
            </Link>
          </CardHeader>
          <CardContent className="space-y-2.5 max-h-80 overflow-y-auto">
            {allSubmissions.length === 0 ? (
              <p className="text-sm text-slate-400 py-8 text-center">No sheet submissions yet.</p>
            ) : (
              allSubmissions.slice(0, 6).map((sub) => (
                <div
                  key={sub.id}
                  className="flex items-center justify-between p-3 rounded-xl border border-slate-200 text-sm"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <Badge variant="indigo">{sub.courseCode}</Badge>
                      <span className="font-semibold text-slate-900 truncate">
                        {sub.student.name}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-1 truncate">
                      {sub.material.title} • {formatDateTime(sub.submittedAt)}
                    </p>
                  </div>
                  <Badge variant={sub.status === "GRADED" ? "emerald" : "amber"}>
                    {sub.status === "GRADED" ? `${sub.grade}/20` : "Pending"}
                  </Badge>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
