"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { ClipboardCheck, Save } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { saveAttendanceBatchAction } from "@/actions/doctor.actions";

export interface AttendanceCourseView {
  id: string;
  code: string;
  name: string;
  students: Array<{
    studentId: string;
    name: string;
    academicId: string;
    presentCount: number;
    absentCount: number;
  }>;
}

export function DoctorAttendanceClient({ courses }: { courses: AttendanceCourseView[] }) {
  const router = useRouter();
  const [selectedCourseId, setSelectedCourseId] = React.useState(courses[0]?.id ?? "");
  const course = courses.find((c) => c.id === selectedCourseId) ?? courses[0];

  const [date, setDate] = React.useState(new Date().toISOString().slice(0, 10));
  const [statuses, setStatuses] = React.useState<Record<string, "PRESENT" | "ABSENT" | "EXCUSED">>({});
  const [saving, setSaving] = React.useState(false);

  if (!course) {
    return <p className="text-slate-500">No assigned courses found.</p>;
  }

  async function handleSave() {
    if (!course) return;
    setSaving(true);
    const records = course.students.map((s) => ({
      studentId: s.studentId,
      status: statuses[s.studentId] ?? "PRESENT",
    }));

    const res = await saveAttendanceBatchAction({
      courseId: course.id,
      date,
      records,
    });
    setSaving(false);
    if (res.error) toast.error(res.error);
    else {
      toast.success(res.success);
      router.refresh();
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Attendance & Absences</h1>
          <p className="text-sm text-slate-500">
            Record lecture/lab attendance for enrolled students
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="px-3.5 py-2 border border-slate-300 rounded-xl bg-white text-sm font-medium"
          />
          <select
            value={course.id}
            onChange={(e) => setSelectedCourseId(e.target.value)}
            className="px-4 py-2 border border-slate-300 rounded-xl bg-white text-sm font-semibold"
          >
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.code} — {c.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <Card>
        <CardHeader className="bg-slate-900 text-white rounded-t-xl flex flex-row items-center justify-between">
          <CardTitle className="text-white flex items-center gap-2">
            <ClipboardCheck className="w-4 h-4" />
            {course.code} — Attendance Sheet ({date})
          </CardTitle>
          <Button size="sm" variant="secondary" onClick={handleSave} disabled={saving || course.students.length === 0}>
            <Save className="w-3.5 h-3.5" />
            {saving ? "Saving..." : "Save Attendance"}
          </Button>
        </CardHeader>
        <CardContent className="p-0 overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead className="bg-slate-100 text-slate-700 border-b border-slate-200">
              <tr>
                <th className="p-3.5">Student</th>
                <th className="p-3.5">Academic ID</th>
                <th className="p-3.5">History (Present / Absent)</th>
                <th className="p-3.5 text-right">Session Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {course.students.length === 0 ? (
                <tr>
                  <td colSpan={4} className="p-8 text-center text-slate-400">
                    No students currently enrolled in {course.code}.
                  </td>
                </tr>
              ) : (
                course.students.map((s) => {
                  const val = statuses[s.studentId] ?? "PRESENT";
                  return (
                    <tr key={s.studentId} className="hover:bg-slate-50">
                      <td className="p-3.5 font-semibold text-slate-900">{s.name}</td>
                      <td className="p-3.5 font-mono text-slate-500">{s.academicId}</td>
                      <td className="p-3.5 text-xs">
                        <span className="text-emerald-700 font-semibold mr-3">
                          {s.presentCount} Present
                        </span>
                        <span className="text-rose-600 font-semibold">{s.absentCount} Absent</span>
                      </td>
                      <td className="p-3.5 text-right">
                        <select
                          value={val}
                          onChange={(e) =>
                            setStatuses((p) => ({
                              ...p,
                              [s.studentId]: e.target.value as "PRESENT" | "ABSENT" | "EXCUSED",
                            }))
                          }
                          className="px-3 py-1.5 border border-slate-300 rounded-lg text-xs font-semibold bg-white"
                        >
                          <option value="PRESENT">Present</option>
                          <option value="ABSENT">Absent</option>
                          <option value="EXCUSED">Excused</option>
                        </select>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}
