"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { FileCheck2, Plus, Trash2, Users } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Modal } from "@/components/ui/modal";
import { createExamAction, deleteExamAction } from "@/actions/doctor.actions";

export interface DoctorExamView {
  id: string;
  courseId: string;
  courseCode: string;
  courseName: string;
  title: string;
  description: string | null;
  durationMinutes: number;
  totalMarks: number;
  startAt: string;
  deadlineAt: string;
  countsTowardGrade: string;
  questionCount: number;
  attempts: Array<{
    id: string;
    studentName: string;
    academicId: string;
    status: string;
    score: number | null;
    maxScore: number;
    submittedAt: string | null;
  }>;
}

interface QuestionDraft {
  type: "MCQ" | "TRUE_FALSE";
  prompt: string;
  options: string[];
  correctOptionIndex: number;
  marks: number;
}

export function DoctorExamsClient({
  courses,
  exams,
}: {
  courses: Array<{ id: string; code: string; name: string }>;
  exams: DoctorExamView[];
}) {
  const router = useRouter();
  const [builderOpen, setBuilderOpen] = React.useState(false);
  const [saving, setSaving] = React.useState(false);

  const [courseId, setCourseId] = React.useState(courses[0]?.id ?? "");
  const [title, setTitle] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [durationMinutes, setDurationMinutes] = React.useState(20);
  const [countsTowardGrade, setCountsTowardGrade] = React.useState<"QUIZ" | "MIDTERM" | "FINAL" | "NONE">("MIDTERM");

  const [startAt, setStartAt] = React.useState("");
  const [deadlineAt, setDeadlineAt] = React.useState("");

  const [questions, setQuestions] = React.useState<QuestionDraft[]>([
    {
      type: "MCQ",
      prompt: "",
      options: ["Option A", "Option B", "Option C", "Option D"],
      correctOptionIndex: 0,
      marks: 5,
    },
  ]);

  function addQuestion(type: "MCQ" | "TRUE_FALSE") {
    setQuestions((prev) => [
      ...prev,
      type === "TRUE_FALSE"
        ? {
            type: "TRUE_FALSE",
            prompt: "",
            options: ["True", "False"],
            correctOptionIndex: 0,
            marks: 5,
          }
        : {
            type: "MCQ",
            prompt: "",
            options: ["Option A", "Option B", "Option C", "Option D"],
            correctOptionIndex: 0,
            marks: 5,
          },
    ]);
  }

  function openBuilder() {
    const now = Date.now();
    setStartAt(new Date(now - 5 * 60000).toISOString().slice(0, 16));
    setDeadlineAt(new Date(now + 7 * 24 * 60 * 60000).toISOString().slice(0, 16));
    setBuilderOpen(true);
  }

  async function handleCreateExam(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    const res = await createExamAction({
      courseId,
      title,
      description,
      durationMinutes: Number(durationMinutes),
      startAt,
      deadlineAt,
      countsTowardGrade,
      questions,
    });
    setSaving(false);
    if (res.error) {
      toast.error(res.error);
    } else {
      toast.success(res.success);
      setBuilderOpen(false);
      setTitle("");
      setDescription("");
      router.refresh();
    }
  }

  async function handleDelete(id: string) {
    const res = await deleteExamAction(id);
    if (res.error) toast.error(res.error);
    else {
      toast.success(res.success);
      router.refresh();
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Online Exam Builder & Auto-Grading</h1>
          <p className="text-sm text-slate-500">
            Create timed MCQ & True/False exams with strict deadlines and instant gradebook sync
          </p>
        </div>
        <Button variant="secondary" onClick={openBuilder}>
          <Plus className="w-4 h-4" />
          Create Online Exam
        </Button>
      </div>

      <div className="space-y-4">
        {exams.map((ex) => {
          const avgScore =
            ex.attempts.length > 0
              ? (
                  ex.attempts.reduce((s, a) => s + (a.score ?? 0), 0) / ex.attempts.length
                ).toFixed(1)
              : null;

          return (
            <Card key={ex.id}>
              <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <Badge variant="indigo">{ex.courseCode}</Badge>
                    <Badge variant="sky">{ex.countsTowardGrade}</Badge>
                    <span className="text-xs text-slate-500">
                      {ex.questionCount} Qs • {ex.totalMarks} Marks • {ex.durationMinutes} min
                    </span>
                  </div>
                  <CardTitle className="mt-1.5 text-lg">{ex.title}</CardTitle>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Window: {new Date(ex.startAt).toLocaleString()} →{" "}
                    {new Date(ex.deadlineAt).toLocaleString()}
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  {avgScore !== null && (
                    <Badge variant="emerald">
                      Avg: {avgScore}/{ex.totalMarks}
                    </Badge>
                  )}
                  <Button size="sm" variant="danger" onClick={() => handleDelete(ex.id)}>
                    <Trash2 className="w-3.5 h-3.5" />
                  </Button>
                </div>
              </CardHeader>
              <CardContent>
                <div className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2 flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5" />
                  Student Attempts ({ex.attempts.length})
                </div>
                {ex.attempts.length === 0 ? (
                  <p className="text-xs text-slate-400">No student attempts recorded yet.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead className="bg-slate-100 text-slate-700">
                        <tr>
                          <th className="p-2.5">Student</th>
                          <th className="p-2.5">Status</th>
                          <th className="p-2.5">Score</th>
                          <th className="p-2.5">Submitted</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {ex.attempts.map((a) => (
                          <tr key={a.id}>
                            <td className="p-2.5 font-semibold text-slate-800">
                              {a.studentName} ({a.academicId})
                            </td>
                            <td className="p-2.5">
                              <Badge variant={a.status === "IN_PROGRESS" ? "amber" : "emerald"}>
                                {a.status}
                              </Badge>
                            </td>
                            <td className="p-2.5 font-bold text-slate-900">
                              {a.score !== null ? `${a.score}/${a.maxScore}` : "-"}
                            </td>
                            <td className="p-2.5 text-slate-500">
                              {a.submittedAt ? new Date(a.submittedAt).toLocaleString() : "-"}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Modal
        open={builderOpen}
        onClose={() => setBuilderOpen(false)}
        title="Build Auto-Graded Online Exam"
        description="Configure exam timing, gradebook sync, and MCQ / True-False questions."
        maxWidthClass="max-w-3xl"
      >
        <form onSubmit={handleCreateExam} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Course</label>
              <select
                value={courseId}
                onChange={(e) => setCourseId(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              >
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.code} — {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Counts Toward Gradebook
              </label>
              <select
                value={countsTowardGrade}
                onChange={(e) =>
                  setCountsTowardGrade(e.target.value as "QUIZ" | "MIDTERM" | "FINAL" | "NONE")
                }
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              >
                <option value="MIDTERM">Midterm (/20)</option>
                <option value="QUIZ">Quiz (/20)</option>
                <option value="FINAL">Final (/60)</option>
                <option value="NONE">Practice Only (No Sync)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-600 mb-1">Exam Title</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Midterm Quiz 2"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Duration (Minutes)
              </label>
              <input
                type="number"
                min={1}
                max={240}
                required
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(Number(e.target.value))}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Start At</label>
              <input
                type="datetime-local"
                required
                value={startAt}
                onChange={(e) => setStartAt(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Strict Deadline
              </label>
              <input
                type="datetime-local"
                required
                value={deadlineAt}
                onChange={(e) => setDeadlineAt(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Description (Optional)
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
            />
          </div>

          <div className="space-y-3 pt-2 border-t border-slate-100">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Questions ({questions.length}) • Total:{" "}
                {questions.reduce((s, q) => s + Number(q.marks || 0), 0)} Marks
              </span>
              <div className="flex gap-2">
                <Button type="button" size="sm" variant="outline" onClick={() => addQuestion("MCQ")}>
                  + MCQ
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => addQuestion("TRUE_FALSE")}
                >
                  + True/False
                </Button>
              </div>
            </div>

            {questions.map((q, qIdx) => (
              <div key={qIdx} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <Badge variant="indigo">
                    Q{qIdx + 1} ({q.type})
                  </Badge>
                  <div className="flex items-center gap-2">
                    <label className="text-xs text-slate-500">Marks:</label>
                    <input
                      type="number"
                      min={1}
                      max={50}
                      value={q.marks}
                      onChange={(e) =>
                        setQuestions((prev) =>
                          prev.map((item, idx) =>
                            idx === qIdx ? { ...item, marks: Number(e.target.value) } : item
                          )
                        )
                      }
                      className="w-16 px-2 py-1 border border-slate-300 rounded text-xs"
                    />
                    {questions.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setQuestions((prev) => prev.filter((_, idx) => idx !== qIdx))
                        }
                        className="text-rose-600 text-xs font-semibold cursor-pointer"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </div>

                <input
                  type="text"
                  required
                  value={q.prompt}
                  onChange={(e) =>
                    setQuestions((prev) =>
                      prev.map((item, idx) =>
                        idx === qIdx ? { ...item, prompt: e.target.value } : item
                      )
                    )
                  }
                  placeholder="Enter question prompt..."
                  className="w-full px-3 py-1.5 border border-slate-300 rounded-lg text-sm bg-white"
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {q.options.map((opt, oIdx) => (
                    <div key={oIdx} className="flex items-center gap-2">
                      <input
                        type="radio"
                        name={`correct_${qIdx}`}
                        checked={q.correctOptionIndex === oIdx}
                        onChange={() =>
                          setQuestions((prev) =>
                            prev.map((item, idx) =>
                              idx === qIdx ? { ...item, correctOptionIndex: oIdx } : item
                            )
                          )
                        }
                        title="Mark as correct answer"
                      />
                      <input
                        type="text"
                        required
                        disabled={q.type === "TRUE_FALSE"}
                        value={opt}
                        onChange={(e) =>
                          setQuestions((prev) =>
                            prev.map((item, idx) =>
                              idx === qIdx
                                ? {
                                    ...item,
                                    options: item.options.map((o, oi) =>
                                      oi === oIdx ? e.target.value : o
                                    ),
                                  }
                                : item
                            )
                          )
                        }
                        className="w-full px-2.5 py-1 border border-slate-300 rounded text-xs bg-white"
                      />
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={() => setBuilderOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="secondary" disabled={saving}>
              <FileCheck2 className="w-4 h-4" />
              {saving ? "Publishing..." : "Publish Exam"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
