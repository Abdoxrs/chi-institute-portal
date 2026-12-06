"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, CheckCircle2, Clock, Send, XCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  saveExamProgressAction,
  startExamAttemptAction,
  submitExamAttemptAction,
} from "@/actions/student.actions";

export interface ExamQuestionClient {
  id: string;
  type: string;
  prompt: string;
  options: string[];
  marks: number;
  correctOptionIndex?: number;
}

export function ExamRunnerClient({
  exam,
  attempt,
  questions,
  initialNowMs,
}: {
  exam: {
    id: string;
    title: string;
    description: string | null;
    courseCode: string;
    courseName: string;
    durationMinutes: number;
    totalMarks: number;
    deadlineAt: string;
  };
  attempt: {
    id: string;
    startedAt: string;
    submittedAt: string | null;
    status: string;
    score: number | null;
    answers: Record<string, number>;
  } | null;
  questions: ExamQuestionClient[];
  initialNowMs: number;
}) {
  const router = useRouter();
  const [answers, setAnswers] = React.useState<Record<string, number>>(attempt?.answers ?? {});
  const [submitting, setSubmitting] = React.useState(false);
  const [starting, setStarting] = React.useState(false);

  const isCompleted = attempt && attempt.status !== "IN_PROGRESS";

  // Compute remaining seconds based on startedAt + durationMinutes vs deadlineAt
  const getRemainingSeconds = React.useCallback((nowMs: number) => {
    if (!attempt || isCompleted) return 0;
    const startedMs = new Date(attempt.startedAt).getTime();
    const durationEndMs = startedMs + exam.durationMinutes * 60 * 1000;
    const deadlineMs = new Date(exam.deadlineAt).getTime();
    const targetEnd = Math.min(durationEndMs, deadlineMs);
    return Math.max(0, Math.floor((targetEnd - nowMs) / 1000));
  }, [attempt, isCompleted, exam.durationMinutes, exam.deadlineAt]);

  const [secondsLeft, setSecondsLeft] = React.useState<number>(() =>
    getRemainingSeconds(initialNowMs)
  );
  const answersRef = React.useRef(answers);
  const progressTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  React.useEffect(() => {
    answersRef.current = answers;
  }, [answers]);

  const handleSubmit = React.useCallback(
    async (autoSubmitted = false) => {
      if (submitting) return;
      setSubmitting(true);
      if (progressTimerRef.current) {
        clearTimeout(progressTimerRef.current);
        progressTimerRef.current = null;
      }
      if (attempt && !isCompleted) {
        await saveExamProgressAction({ examId: exam.id, answers: answersRef.current });
      }
      const res = await submitExamAttemptAction({
        examId: exam.id,
        answers: answersRef.current,
        autoSubmitted,
      });
      setSubmitting(false);
      if (res.error) {
        toast.error(res.error);
      } else {
        toast.success(`${res.success} Score: ${res.score}/${res.maxScore}`);
        router.refresh();
      }
    },
    [attempt, exam.id, isCompleted, router, submitting]
  );

  React.useEffect(() => {
    if (!attempt || isCompleted) return;
    progressTimerRef.current = setTimeout(() => {
      progressTimerRef.current = null;
      void saveExamProgressAction({ examId: exam.id, answers }).then((result) => {
        if (result.error) toast.error(result.error);
      });
    }, 500);

    return () => {
      if (progressTimerRef.current) {
        clearTimeout(progressTimerRef.current);
        progressTimerRef.current = null;
      }
    };
  }, [answers, attempt, exam.id, isCompleted]);

  React.useEffect(() => {
    if (!attempt || isCompleted) return;

    const timer = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          void handleSubmit(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [attempt, isCompleted, handleSubmit]);

  async function handleStart() {
    setStarting(true);
    const res = await startExamAttemptAction(exam.id);
    setStarting(false);
    if (res.error) {
      toast.error(res.error);
    } else {
      router.refresh();
    }
  }

  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex items-center justify-between gap-4">
        <Link
          href="/student/exams"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Exams
        </Link>

        {attempt && !isCompleted && (
          <div
            className={`px-4 py-2 rounded-xl font-mono text-sm font-bold flex items-center gap-2 border ${
              secondsLeft <= 60
                ? "bg-rose-50 text-rose-700 border-rose-200 animate-pulse"
                : "bg-slate-900 text-white border-slate-800"
            }`}
          >
            <Clock className="w-4 h-4" />
            {String(mins).padStart(2, "0")}:{String(secs).padStart(2, "0")}
          </div>
        )}
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-2">
            <Badge variant="indigo">{exam.courseCode}</Badge>
            <span className="text-xs font-semibold text-slate-500">
              {exam.totalMarks} Total Marks • {exam.durationMinutes} Minutes
            </span>
          </div>
          <CardTitle className="text-xl mt-2">{exam.title}</CardTitle>
          <p className="text-sm text-slate-500">{exam.courseName}</p>
        </CardHeader>
        <CardContent>
          {!attempt ? (
            <div className="space-y-4">
              {exam.description && <p className="text-sm text-slate-600">{exam.description}</p>}
              <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
                Once you click <strong>Start Exam</strong>, your {exam.durationMinutes}-minute
                countdown begins immediately. When the timer reaches 00:00, your answers are
                automatically submitted and graded.
              </div>
              <Button size="lg" variant="secondary" onClick={handleStart} disabled={starting}>
                {starting ? "Starting..." : "Start Exam Now"}
              </Button>
            </div>
          ) : isCompleted ? (
            <div className="p-5 rounded-xl bg-emerald-50 border border-emerald-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                  Auto-Graded Result ({attempt.status.replace("_", " ")})
                </p>
                <p className="text-3xl font-bold text-emerald-900 mt-1">
                  {attempt.score} / {exam.totalMarks}
                </p>
              </div>
              <Badge variant="emerald" className="text-sm px-4 py-1.5">
                {Math.round(((attempt.score ?? 0) / exam.totalMarks) * 100)}%
              </Badge>
            </div>
          ) : (
            <p className="text-xs text-slate-500">
              Select the best answer for each question below and click Submit when finished.
            </p>
          )}
        </CardContent>
      </Card>

      {attempt && (
        <div className="space-y-4">
          {questions.map((q, idx) => {
            const selected = answers[q.id];
            const showReview = Boolean(isCompleted && typeof q.correctOptionIndex === "number");
            const isCorrect = showReview && selected === q.correctOptionIndex;

            return (
              <Card key={q.id}>
                <CardContent className="p-5 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="text-sm font-bold text-slate-900">
                      Q{idx + 1}. {q.prompt}
                    </h3>
                    <div className="flex items-center gap-2 shrink-0">
                      <Badge variant="default">{q.marks} pts</Badge>
                      {showReview &&
                        (isCorrect ? (
                          <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                        ) : (
                          <XCircle className="w-5 h-5 text-rose-600" />
                        ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    {q.options.map((opt, oIdx) => {
                      const isPicked = selected === oIdx;
                      const isAnswer = showReview && q.correctOptionIndex === oIdx;

                      return (
                        <label
                          key={oIdx}
                          className={`flex items-center gap-3 p-3 rounded-xl border text-sm transition ${
                            isCompleted ? "cursor-default" : "cursor-pointer"
                          } ${
                            showReview
                              ? isAnswer
                                ? "bg-emerald-50 border-emerald-400 text-emerald-900 font-semibold"
                                : isPicked
                                ? "bg-rose-50 border-rose-300 text-rose-900"
                                : "border-slate-200 text-slate-600"
                              : isPicked
                              ? "bg-indigo-50 border-indigo-500 text-indigo-900 font-medium"
                              : "border-slate-200 hover:bg-slate-50 text-slate-700"
                          }`}
                        >
                          <input
                            type="radio"
                            name={`q_${q.id}`}
                            disabled={Boolean(isCompleted)}
                            checked={isPicked}
                            onChange={() => {
                              const next = { ...answersRef.current, [q.id]: oIdx };
                              setAnswers(next);
                            }}
                            className="accent-indigo-600"
                          />
                          <span>{opt}</span>
                        </label>
                      );
                    })}
                  </div>
                </CardContent>
              </Card>
            );
          })}

          {!isCompleted && (
            <div className="flex justify-end">
              <Button
                size="lg"
                variant="success"
                onClick={() => handleSubmit(false)}
                disabled={submitting}
              >
                <Send className="w-4 h-4" />
                {submitting ? "Grading..." : "Submit & Auto-Grade Exam"}
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
