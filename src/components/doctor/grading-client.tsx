"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Download, Save } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  gradeSheetSubmissionAction,
  updateEnrollmentScoresAction,
} from "@/actions/doctor.actions";

export interface GradingCourseView {
  id: string;
  code: string;
  name: string;
  submissions: Array<{
    id: string;
    studentName: string;
    academicId: string;
    materialTitle: string;
    fileName: string;
    fileUrl: string;
    status: string;
    grade: number | null;
    maxGrade: number;
    feedback: string | null;
    submittedAt: string;
  }>;
  enrollments: Array<{
    id: string;
    studentName: string;
    academicId: string;
    sheetScore: number | null;
    midtermScore: number | null;
    finalExamScore: number | null;
    totalScore: number | null;
    letterGrade: string | null;
    status: string;
  }>;
}

export function DoctorGradingClient({ courses }: { courses: GradingCourseView[] }) {
  const router = useRouter();
  const [selectedCourseId, setSelectedCourseId] = React.useState(courses[0]?.id ?? "");
  const course = courses.find((c) => c.id === selectedCourseId) ?? courses[0];

  const [subGrades, setSubGrades] = React.useState<Record<string, string>>({});
  const [subFeedback, setSubFeedback] = React.useState<Record<string, string>>({});
  const [scoresDraft, setScoresDraft] = React.useState<
    Record<string, { sheet: string; midterm: string; final: string }>
  >({});
  const [savingId, setSavingId] = React.useState<string | null>(null);

  if (!course) {
    return <p className="text-slate-500">No assigned courses found.</p>;
  }

  async function handleGradeSubmission(sub: GradingCourseView["submissions"][number]) {
    const rawGrade = subGrades[sub.id] ?? (sub.grade !== null ? String(sub.grade) : "");
    const gradeNum = Number(rawGrade);
    if (Number.isNaN(gradeNum) || gradeNum < 0 || gradeNum > 20) {
      toast.error("Enter a valid sheet grade between 0 and 20.");
      return;
    }
    const feedback = subFeedback[sub.id] ?? sub.feedback ?? "";

    setSavingId(sub.id);
    const res = await gradeSheetSubmissionAction({
      submissionId: sub.id,
      grade: gradeNum,
      feedback,
    });
    setSavingId(null);
    if (res.error) toast.error(res.error);
    else {
      toast.success(res.success);
      router.refresh();
    }
  }

  async function handleSaveEnrollmentScores(enr: GradingCourseView["enrollments"][number]) {
    const draft = scoresDraft[enr.id];
    const parseOpt = (val: string | undefined, fallback: number | null) => {
      if (val === undefined) return fallback;
      if (val.trim() === "") return null;
      return Number(val);
    };

    const sheetScore = parseOpt(draft?.sheet, enr.sheetScore);
    const midtermScore = parseOpt(draft?.midterm, enr.midtermScore);
    const finalExamScore = parseOpt(draft?.final, enr.finalExamScore);

    setSavingId(enr.id);
    const res = await updateEnrollmentScoresAction({
      enrollmentId: enr.id,
      sheetScore,
      midtermScore,
      finalExamScore,
    });
    setSavingId(null);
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
          <h1 className="text-2xl font-bold text-slate-900">Sheet Review & Course Gradebook</h1>
          <p className="text-sm text-slate-500">
            Download student solutions, assign sheet grades & feedback, and manage final marks
          </p>
        </div>

        <select
          value={course.id}
          onChange={(e) => setSelectedCourseId(e.target.value)}
          className="px-4 py-2 border border-slate-300 rounded-xl bg-white text-sm font-semibold text-slate-800 shadow-xs"
        >
          {courses.map((c) => (
            <option key={c.id} value={c.id}>
              {c.code} — {c.name} ({c.enrollments.length} Students)
            </option>
          ))}
        </select>
      </div>

      {/* Sheet Submissions Table */}
      <Card>
        <CardHeader className="bg-slate-900 text-white rounded-t-xl">
          <CardTitle className="text-white">
            {course.code} — Student Sheet Submissions ({course.submissions.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0 overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead className="bg-slate-100 text-slate-700 border-b border-slate-200">
              <tr>
                <th className="p-3.5">Student</th>
                <th className="p-3.5">Sheet</th>
                <th className="p-3.5">Solution File</th>
                <th className="p-3.5">Grade (/20)</th>
                <th className="p-3.5">Feedback</th>
                <th className="p-3.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {course.submissions.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-slate-400">
                    No student sheet submissions for {course.code} yet.
                  </td>
                </tr>
              ) : (
                course.submissions.map((sub) => (
                  <tr key={sub.id} className="hover:bg-slate-50/60">
                    <td className="p-3.5">
                      <p className="font-semibold text-slate-900">{sub.studentName}</p>
                      <p className="text-xs font-mono text-slate-400">{sub.academicId}</p>
                    </td>
                    <td className="p-3.5 text-slate-700">{sub.materialTitle}</td>
                    <td className="p-3.5">
                      <a
                        href={`/api/files/download?path=${encodeURIComponent(sub.fileUrl)}&name=${encodeURIComponent(sub.fileName)}`}
                      >
                        <Button size="sm" variant="outline">
                          <Download className="w-3.5 h-3.5" />
                          {sub.fileName}
                        </Button>
                      </a>
                    </td>
                    <td className="p-3.5">
                      <input
                        type="number"
                        min={0}
                        max={20}
                        step={0.5}
                        value={subGrades[sub.id] ?? (sub.grade !== null ? String(sub.grade) : "")}
                        onChange={(e) =>
                          setSubGrades((p) => ({ ...p, [sub.id]: e.target.value }))
                        }
                        className="w-20 px-2.5 py-1.5 border border-slate-300 rounded-lg text-sm font-semibold"
                        placeholder="0-20"
                      />
                    </td>
                    <td className="p-3.5">
                      <input
                        type="text"
                        value={subFeedback[sub.id] ?? sub.feedback ?? ""}
                        onChange={(e) =>
                          setSubFeedback((p) => ({ ...p, [sub.id]: e.target.value }))
                        }
                        className="w-52 px-2.5 py-1.5 border border-slate-300 rounded-lg text-xs"
                        placeholder="Leave written feedback..."
                      />
                    </td>
                    <td className="p-3.5 text-right">
                      <Button
                        size="sm"
                        variant={sub.status === "GRADED" ? "success" : "primary"}
                        disabled={savingId === sub.id}
                        onClick={() => handleGradeSubmission(sub)}
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        {sub.status === "GRADED" ? "Update" : "Grade"}
                      </Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </CardContent>
      </Card>

      {/* Course Gradebook */}
      <Card>
        <CardHeader className="bg-indigo-950 text-white rounded-t-xl">
          <CardTitle className="text-white">
            {course.code} — Coursework & Final Gradebook ({course.enrollments.length} Enrolled)
          </CardTitle>
        </CardHeader>
        <CardContent className="p-0 overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead className="bg-slate-100 text-slate-700 border-b border-slate-200">
              <tr>
                <th className="p-3.5">Student</th>
                <th className="p-3.5">Sheets (/20)</th>
                <th className="p-3.5">Midterm (/20)</th>
                <th className="p-3.5">Final (/60)</th>
                <th className="p-3.5">Total (/100)</th>
                <th className="p-3.5">Letter</th>
                <th className="p-3.5 text-right">Save</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {course.enrollments.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-slate-400">
                    No students currently enrolled in {course.code}.
                  </td>
                </tr>
              ) : (
                course.enrollments.map((enr) => {
                  const d = scoresDraft[enr.id] ?? {
                    sheet: enr.sheetScore !== null ? String(enr.sheetScore) : "",
                    midterm: enr.midtermScore !== null ? String(enr.midtermScore) : "",
                    final: enr.finalExamScore !== null ? String(enr.finalExamScore) : "",
                  };

                  return (
                    <tr key={enr.id} className="hover:bg-slate-50/60">
                      <td className="p-3.5">
                        <p className="font-semibold text-slate-900">{enr.studentName}</p>
                        <p className="text-xs font-mono text-slate-400">{enr.academicId}</p>
                      </td>
                      <td className="p-3.5">
                        <input
                          type="number"
                          min={0}
                          max={20}
                          step={0.5}
                          value={d.sheet}
                          onChange={(e) =>
                            setScoresDraft((p) => ({
                              ...p,
                              [enr.id]: { ...d, sheet: e.target.value },
                            }))
                          }
                          className="w-20 px-2.5 py-1.5 border border-slate-300 rounded-lg text-sm"
                        />
                      </td>
                      <td className="p-3.5">
                        <input
                          type="number"
                          min={0}
                          max={20}
                          step={0.5}
                          value={d.midterm}
                          onChange={(e) =>
                            setScoresDraft((p) => ({
                              ...p,
                              [enr.id]: { ...d, midterm: e.target.value },
                            }))
                          }
                          className="w-20 px-2.5 py-1.5 border border-slate-300 rounded-lg text-sm"
                        />
                      </td>
                      <td className="p-3.5">
                        <input
                          type="number"
                          min={0}
                          max={60}
                          step={0.5}
                          value={d.final}
                          onChange={(e) =>
                            setScoresDraft((p) => ({
                              ...p,
                              [enr.id]: { ...d, final: e.target.value },
                            }))
                          }
                          className="w-20 px-2.5 py-1.5 border border-slate-300 rounded-lg text-sm"
                        />
                      </td>
                      <td className="p-3.5 font-bold text-slate-900">
                        {enr.totalScore !== null ? `${enr.totalScore}/100` : "-"}
                      </td>
                      <td className="p-3.5">
                        {enr.letterGrade ? (
                          <Badge variant={enr.status === "FAILED" ? "rose" : "emerald"}>
                            {enr.letterGrade}
                          </Badge>
                        ) : (
                          <span className="text-slate-400">-</span>
                        )}
                      </td>
                      <td className="p-3.5 text-right">
                        <Button
                          size="sm"
                          disabled={savingId === enr.id}
                          onClick={() => handleSaveEnrollmentScores(enr)}
                        >
                          <Save className="w-3.5 h-3.5" />
                          Save
                        </Button>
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
