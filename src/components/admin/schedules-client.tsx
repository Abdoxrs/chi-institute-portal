"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { CalendarDays, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  addFinalExamSlotAction,
  addScheduleSlotAction,
  deleteFinalExamSlotAction,
  deleteScheduleSlotAction,
} from "@/actions/admin.actions";

export function AdminSchedulesClient({
  courses,
  weeklySlots,
  finalExams,
}: {
  courses: Array<{ id: string; code: string; name: string }>;
  weeklySlots: Array<{
    id: string;
    courseCode: string;
    courseName: string;
    dayOfWeek: string;
    startTime: string;
    endTime: string;
    sessionType: string;
    room: string;
    academicYear: number;
    semesterNumber: number;
  }>;
  finalExams: Array<{
    id: string;
    courseCode: string;
    courseName: string;
    examDate: string;
    timeSlot: string;
    hall: string;
  }>;
}) {
  const router = useRouter();
  const [courseId, setCourseId] = React.useState(courses[0]?.id ?? "");
  const [dayOfWeek, setDayOfWeek] = React.useState<"Saturday" | "Sunday" | "Monday" | "Tuesday" | "Wednesday" | "Thursday">("Saturday");
  const [startTime, setStartTime] = React.useState("09:00");
  const [endTime, setEndTime] = React.useState("11:00");
  const [sessionType, setSessionType] = React.useState<"LECTURE" | "LAB">("LECTURE");
  const [room, setRoom] = React.useState("Lac 212");

  const [examCourseId, setExamCourseId] = React.useState(courses[0]?.id ?? "");
  const [examDate, setExamDate] = React.useState("2027-01-15");
  const [timeSlot, setTimeSlot] = React.useState("10:00 AM - 12:00 PM");
  const [hall, setHall] = React.useState("Hall 101");

  async function handleAddWeekly(e: React.FormEvent) {
    e.preventDefault();
    const res = await addScheduleSlotAction({
      courseId,
      dayOfWeek,
      startTime,
      endTime,
      sessionType,
      room,
    });
    if (res.error) toast.error(res.error);
    else {
      toast.success(res.success);
      router.refresh();
    }
  }

  async function handleAddFinal(e: React.FormEvent) {
    e.preventDefault();
    const res = await addFinalExamSlotAction({
      courseId: examCourseId,
      examDate,
      timeSlot,
      hall,
    });
    if (res.error) toast.error(res.error);
    else {
      toast.success(res.success);
      router.refresh();
    }
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Master Schedule & Exam Hall Manager</h1>
        <p className="text-sm text-slate-500">
          Manage weekly lecture/lab rooms and official final exam hall assignments
        </p>
      </div>

      {/* Weekly Timetable Manager */}
      <Card>
        <CardHeader className="bg-slate-900 text-white rounded-t-xl">
          <CardTitle className="text-white flex items-center gap-2">
            <CalendarDays className="w-4 h-4" />
            Weekly Lecture & Lab Slots ({weeklySlots.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 pt-5">
          <form onSubmit={handleAddWeekly} className="grid grid-cols-1 sm:grid-cols-6 gap-2.5">
            <select
              value={courseId}
              onChange={(e) => setCourseId(e.target.value)}
              className="sm:col-span-2 px-3 py-2 border border-slate-300 rounded-lg text-xs font-medium"
            >
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code} — {c.name}
                </option>
              ))}
            </select>
            <select
              value={dayOfWeek}
              onChange={(e) =>
                setDayOfWeek(
                  e.target.value as
                    | "Saturday"
                    | "Sunday"
                    | "Monday"
                    | "Tuesday"
                    | "Wednesday"
                    | "Thursday"
                )
              }
              className="px-3 py-2 border border-slate-300 rounded-lg text-xs"
            >
              {["Saturday", "Sunday", "Monday", "Tuesday", "Wednesday", "Thursday"].map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={`${startTime}-${endTime}`}
              onChange={(e) => {
                const [s, en] = e.target.value.split("-");
                if (s) setStartTime(s);
                if (en) setEndTime(en);
              }}
              placeholder="09:00-11:00"
              className="px-3 py-2 border border-slate-300 rounded-lg text-xs"
            />
            <select
              value={sessionType}
              onChange={(e) => setSessionType(e.target.value as "LECTURE" | "LAB")}
              className="px-3 py-2 border border-slate-300 rounded-lg text-xs"
            >
              <option value="LECTURE">LECTURE</option>
              <option value="LAB">LAB</option>
            </select>
            <div className="flex gap-2">
              <input
                type="text"
                required
                value={room}
                onChange={(e) => setRoom(e.target.value)}
                placeholder="Room"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
              />
              <Button type="submit" size="sm" variant="secondary">
                <Plus className="w-4 h-4" />
              </Button>
            </div>
          </form>

          <div className="max-h-80 overflow-y-auto border border-slate-200 rounded-xl">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-slate-100 text-slate-700 sticky top-0">
                <tr>
                  <th className="p-3">Course</th>
                  <th className="p-3">Day</th>
                  <th className="p-3">Time</th>
                  <th className="p-3">Type</th>
                  <th className="p-3">Room</th>
                  <th className="p-3 text-right">Remove</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {weeklySlots.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50">
                    <td className="p-3 font-semibold text-slate-800">
                      {s.courseCode} — {s.courseName}
                    </td>
                    <td className="p-3">{s.dayOfWeek}</td>
                    <td className="p-3">
                      {s.startTime}–{s.endTime}
                    </td>
                    <td className="p-3">
                      <Badge variant={s.sessionType === "LAB" ? "emerald" : "sky"}>
                        {s.sessionType}
                      </Badge>
                    </td>
                    <td className="p-3">{s.room}</td>
                    <td className="p-3 text-right">
                      <Button
                        size="sm"
                        variant="danger"
                        onClick={async () => {
                          await deleteScheduleSlotAction(s.id);
                          router.refresh();
                        }}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Final Exam Hall Manager */}
      <Card>
        <CardHeader className="bg-indigo-950 text-white rounded-t-xl">
          <CardTitle className="text-white">
            Official Final Exam Hall Schedule ({finalExams.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 pt-5">
          <form onSubmit={handleAddFinal} className="grid grid-cols-1 sm:grid-cols-5 gap-2.5">
            <select
              value={examCourseId}
              onChange={(e) => setExamCourseId(e.target.value)}
              className="sm:col-span-2 px-3 py-2 border border-slate-300 rounded-lg text-xs font-medium"
            >
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code} — {c.name}
                </option>
              ))}
            </select>
            <input
              type="date"
              required
              value={examDate}
              onChange={(e) => setExamDate(e.target.value)}
              className="px-3 py-2 border border-slate-300 rounded-lg text-xs"
            />
            <input
              type="text"
              required
              value={timeSlot}
              onChange={(e) => setTimeSlot(e.target.value)}
              placeholder="10:00 AM - 12:00 PM"
              className="px-3 py-2 border border-slate-300 rounded-lg text-xs"
            />
            <div className="flex gap-2">
              <input
                type="text"
                required
                value={hall}
                onChange={(e) => setHall(e.target.value)}
                placeholder="Hall 101"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
              />
              <Button type="submit" size="sm" variant="secondary">
                <Plus className="w-4 h-4" />
              </Button>
            </div>
          </form>

          <div className="max-h-72 overflow-y-auto border border-slate-200 rounded-xl">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="bg-slate-100 text-slate-700 sticky top-0">
                <tr>
                  <th className="p-3">Course</th>
                  <th className="p-3">Exam Date</th>
                  <th className="p-3">Time Slot</th>
                  <th className="p-3">Hall</th>
                  <th className="p-3 text-right">Remove</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {finalExams.map((f) => (
                  <tr key={f.id} className="hover:bg-slate-50">
                    <td className="p-3 font-semibold text-slate-800">
                      {f.courseCode} — {f.courseName}
                    </td>
                    <td className="p-3">{new Date(f.examDate).toLocaleDateString()}</td>
                    <td className="p-3">{f.timeSlot}</td>
                    <td className="p-3">
                      <Badge variant="indigo">{f.hall}</Badge>
                    </td>
                    <td className="p-3 text-right">
                      <Button
                        size="sm"
                        variant="danger"
                        onClick={async () => {
                          await deleteFinalExamSlotAction(f.id);
                          router.refresh();
                        }}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
