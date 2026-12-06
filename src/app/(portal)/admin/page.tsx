import Link from "next/link";
import { BookOpen, FileCheck2, GraduationCap, Lock, Users } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { AdminOverviewChart, type YearStatPoint } from "@/components/charts/admin-overview-chart";

export const dynamic = "force-dynamic";

export default async function AdminDashboardPage() {
  await requireRole(["ADMIN"]);

  const [studentsCount, doctorsCount, courses, locksCount, examsCount] = await Promise.all([
    prisma.user.count({ where: { role: "STUDENT" } }),
    prisma.user.count({ where: { role: "DOCTOR" } }),
    prisma.course.findMany({
      include: { _count: { select: { enrollments: true } } },
    }),
    prisma.semesterRegistrationLock.count({ where: { isLocked: true } }),
    prisma.exam.count(),
  ]);

  const chartData: YearStatPoint[] = [1, 2, 3, 4].map((yr) => {
    const yrCourses = courses.filter((c) => c.academicYear === yr);
    return {
      year: `Year ${yr}`,
      courses: yrCourses.length,
      enrollments: yrCourses.reduce((s, c) => s + c._count.enrollments, 0),
    };
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
            Institute Admin Dashboard
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            CHI Institute Management System — Academic Years 1–4 Overview
          </p>
        </div>
        <div className="flex gap-2">
          <Link href="/admin/users">
            <Button size="sm" variant="primary">
              Manage Users & Locks
            </Button>
          </Link>
          <Link href="/admin/courses">
            <Button size="sm" variant="secondary">
              Manage Curriculum
            </Button>
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="border-l-4 border-l-indigo-600">
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase text-slate-500">
                Semester Students
              </span>
              <GraduationCap className="w-5 h-5 text-indigo-600" />
            </div>
            <p className="text-3xl font-bold text-slate-900 mt-2">{studentsCount}</p>
            <p className="text-xs text-slate-500 mt-1">1 per semester (Y1S1–Y4S2)</p>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-emerald-600">
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase text-slate-500">Faculty Doctors</span>
              <Users className="w-5 h-5 text-emerald-600" />
            </div>
            <p className="text-3xl font-bold text-slate-900 mt-2">{doctorsCount}</p>
            <p className="text-xs text-slate-500 mt-1">Active instructors</p>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-slate-900">
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase text-slate-500">Total Courses</span>
              <BookOpen className="w-5 h-5 text-slate-800" />
            </div>
            <p className="text-3xl font-bold text-slate-900 mt-2">{courses.length}</p>
            <p className="text-xs text-slate-500 mt-1">8-semester CS curriculum</p>
          </CardContent>
        </Card>

        <Card className="border-l-4 border-l-amber-500">
          <CardContent className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase text-slate-500">
                Locked Registrations
              </span>
              <Lock className="w-5 h-5 text-amber-500" />
            </div>
            <p className="text-3xl font-bold text-slate-900 mt-2">{locksCount}</p>
            <p className="text-xs text-slate-500 mt-1">{examsCount} Online exams published</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Card className="lg:col-span-8">
          <CardHeader>
            <CardTitle>Courses & Enrollments by Academic Year</CardTitle>
          </CardHeader>
          <CardContent>
            <AdminOverviewChart data={chartData} />
          </CardContent>
        </Card>

        <Card className="lg:col-span-4">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileCheck2 className="w-4 h-4 text-indigo-600" />
              Quick Admin Actions
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <Link
              href="/admin/users"
              className="block p-3.5 rounded-xl border border-slate-200 hover:border-indigo-400 hover:bg-indigo-50/30 transition"
            >
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-900">Unlock Registration</span>
                <Badge variant="amber">Control</Badge>
              </div>
              <p className="text-xs text-slate-500 mt-1">
                Unlock a student&apos;s locked semester or reset user passwords.
              </p>
            </Link>
            <Link
              href="/admin/courses"
              className="block p-3.5 rounded-xl border border-slate-200 hover:border-indigo-400 hover:bg-indigo-50/30 transition"
            >
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-900">Curriculum Builder</span>
                <Badge variant="indigo">Courses</Badge>
              </div>
              <p className="text-xs text-slate-500 mt-1">
                Add courses, edit credit hours, and assign faculty doctors.
              </p>
            </Link>
            <Link
              href="/admin/schedules"
              className="block p-3.5 rounded-xl border border-slate-200 hover:border-indigo-400 hover:bg-indigo-50/30 transition"
            >
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-900">Master Timetable & Halls</span>
                <Badge variant="emerald">Schedule</Badge>
              </div>
              <p className="text-xs text-slate-500 mt-1">
                Manage weekly lecture/lab rooms and final exam halls.
              </p>
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
