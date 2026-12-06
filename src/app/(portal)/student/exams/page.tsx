import Link from "next/link";
import { CalendarDays, CheckCircle2, Clock, FileText, Lock, PlayCircle } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireStudentProfile } from "@/lib/auth";
import { formatDateOnly, formatDateTime } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";

export const dynamic = "force-dynamic";

export default async function StudentExamsPage() {
  const { user, profile } = await requireStudentProfile();

  const enrollments = await prisma.enrollment.findMany({
    where: {
      studentId: user.id,
      academicYear: profile.academicYear,
      semesterNumber: profile.currentSemester,
    },
    include: {
      course: {
        include: {
          exams: {
            where: { isPublished: true },
            include: {
              attempts: { where: { studentId: user.id } },
              questions: { select: { id: true } },
            },
            orderBy: { deadlineAt: "asc" },
          },
          finalExamSchedules: {
            orderBy: { examDate: "asc" },
          },
        },
      },
    },
    orderBy: { course: { code: "asc" } },
  });

  if (enrollments.length === 0) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Online Exams & Final Schedule</h1>
          <p className="text-sm text-slate-500">Take timed online quizzes and view official exam halls</p>
        </div>
        <EmptyState
          icon={<Lock className="w-7 h-7" />}
          title="No Registered Courses"
          description="Register for courses first to unlock online exams and view your final exam schedule."
          action={
            <Link href="/student/registration">
              <Button>Go to Course Registration</Button>
            </Link>
          }
        />
      </div>
    );
  }

  const now = new Date();
  const onlineExams = enrollments.flatMap((e) =>
    e.course.exams.map((ex) => ({
      ...ex,
      courseCode: e.course.code,
      courseName: e.course.name,
      attempt: ex.attempts[0] ?? null,
    }))
  );

  const finalSchedules = enrollments.flatMap((e) =>
    e.course.finalExamSchedules.map((f) => ({
      ...f,
      courseCode: e.course.code,
      courseName: e.course.name,
    }))
  );

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Online Exams & Final Schedule</h1>
        <p className="text-sm text-slate-500">
          Active timed assessments auto-grade upon submission and sync directly with your course gradebook
        </p>
      </div>

      {/* Online Exams */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {onlineExams.length === 0 ? (
          <Card className="md:col-span-2">
            <CardContent className="p-8 text-center text-slate-400 text-sm">
              No online exams published for your registered courses yet.
            </CardContent>
          </Card>
        ) : (
          onlineExams.map((ex) => {
            const completed = ex.attempt && ex.attempt.status !== "IN_PROGRESS";
            const isUpcoming = now < ex.startAt;
            const isExpired = now > ex.deadlineAt && !completed;
            const isActive = !completed && !isUpcoming && !isExpired;
            // The attempt may expire before the exam window closes (duration
            // limit). Such attempts must still be finalised server-side.
            const attemptExpired =
              Boolean(ex.attempt && ex.attempt.status === "IN_PROGRESS") &&
              now.getTime() >
                Math.min(
                  (ex.attempt?.startedAt.getTime() ?? 0) + ex.durationMinutes * 60 * 1000,
                  ex.deadlineAt.getTime()
                );

            return (
              <Card key={ex.id} className="flex flex-col justify-between">
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="indigo">{ex.courseCode}</Badge>
                    {completed ? (
                      <Badge variant="emerald">
                        <CheckCircle2 className="w-3 h-3 mr-1" />
                        Score: {ex.attempt?.score}/{ex.totalMarks}
                      </Badge>
                    ) : isActive && !attemptExpired ? (
                      <Badge variant="sky">Active Now</Badge>
                    ) : isUpcoming ? (
                      <Badge variant="amber">Upcoming</Badge>
                    ) : attemptExpired ? (
                      <Badge variant="rose">Time Expired</Badge>
                    ) : (
                      <Badge variant="rose">Closed (Deadline Passed)</Badge>
                    )}
                  </div>
                  <CardTitle className="mt-2">{ex.title}</CardTitle>
                  <p className="text-xs text-slate-500">{ex.courseName}</p>
                </CardHeader>
                <CardContent className="space-y-4">
                  {ex.description && (
                    <p className="text-xs text-slate-600">{ex.description}</p>
                  )}
                  <div className="grid grid-cols-2 gap-2 text-xs bg-slate-50 p-3 rounded-xl border border-slate-100">
                    <div>
                      <span className="text-slate-400 block">Duration</span>
                      <span className="font-semibold text-slate-800">{ex.durationMinutes} mins</span>
                    </div>
                    <div>
                      <span className="text-slate-400 block">Questions / Marks</span>
                      <span className="font-semibold text-slate-800">
                        {ex.questions.length} Qs • {ex.totalMarks} pts
                      </span>
                    </div>
                    <div className="col-span-2">
                      <span className="text-slate-400 block">Window</span>
                      <span className="font-medium text-slate-700">
                        {formatDateTime(ex.startAt)} → {formatDateTime(ex.deadlineAt)}
                      </span>
                    </div>
                  </div>

                  <div>
                    {completed ? (
                      <Link href={`/student/exams/${ex.id}`}>
                        <Button variant="outline" className="w-full">
                          <FileText className="w-4 h-4" />
                          View Graded Results
                        </Button>
                      </Link>
                    ) : isActive || attemptExpired ? (
                      <Link href={`/student/exams/${ex.id}`}>
                        <Button variant="secondary" className="w-full">
                          <PlayCircle className="w-4 h-4" />
                          {attemptExpired
                            ? "Finalize Expired Attempt"
                            : ex.attempt
                            ? "Resume Exam"
                            : "Start Online Exam"}
                        </Button>
                      </Link>
                    ) : (
                      <Button variant="outline" className="w-full" disabled>
                        <Clock className="w-4 h-4" />
                        {isUpcoming ? "Opens Soon" : "Deadline Locked"}
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })
        )}
      </div>

      {/* Official Final Exam Schedule */}
      <Card>
        <CardHeader className="bg-slate-900 text-white rounded-t-xl">
          <CardTitle className="text-white flex items-center gap-2">
            <CalendarDays className="w-4 h-4" />
            Official Final Exam Schedule
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0 overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead className="bg-slate-100 text-slate-700 border-b border-slate-200">
              <tr>
                <th className="p-4">Code</th>
                <th className="p-4">Subject</th>
                <th className="p-4">Exam Date</th>
                <th className="p-4">Time</th>
                <th className="p-4">Hall</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {finalSchedules.length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-6 text-center text-slate-400">
                    Final exam halls will be announced soon.
                  </td>
                </tr>
              ) : (
                finalSchedules.map((f) => (
                  <tr key={f.id} className="hover:bg-slate-50">
                    <td className="p-4 font-bold text-slate-900">{f.courseCode}</td>
                    <td className="p-4 font-medium text-slate-800">{f.courseName}</td>
                    <td className="p-4 text-slate-600">{formatDateOnly(f.examDate)}</td>
                    <td className="p-4 text-slate-600">{f.timeSlot}</td>
                    <td className="p-4">
                      <Badge variant="indigo">{f.hall}</Badge>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}
