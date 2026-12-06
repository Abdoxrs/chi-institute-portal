"use client";

import * as React from "react";
import { Award, BookOpen, GraduationCap } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export interface ResultCourseRow {
  id: string;
  code: string;
  name: string;
  creditHours: number;
  sheetScore: number | null;
  midtermScore: number | null;
  finalExamScore: number | null;
  totalScore: number | null;
  letterGrade: string | null;
  status: string;
}

export interface TermResultGroup {
  key: string;
  label: string;
  semesterGpa: number;
  courses: ResultCourseRow[];
}

export function ResultsClient({
  terms,
  defaultTermKey,
  cgpa,
  totalEarnedCredits,
}: {
  terms: TermResultGroup[];
  defaultTermKey: string;
  cgpa: number;
  totalEarnedCredits: number;
}) {
  const [selectedKey, setSelectedKey] = React.useState(defaultTermKey);
  const currentTerm = terms.find((t) => t.key === selectedKey) ?? terms[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Academic Results & Transcript</h1>
          <p className="text-sm text-slate-500">
            Select an academic year and semester to inspect course grades and GPA
          </p>
        </div>

        <div className="flex items-center gap-2">
          <label className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Select Term:
          </label>
          <select
            value={selectedKey}
            onChange={(e) => setSelectedKey(e.target.value)}
            className="px-4 py-2 border border-slate-300 rounded-xl bg-white text-sm font-semibold text-slate-800 shadow-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            {terms.map((t) => (
              <option key={t.key} value={t.key}>
                {t.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* GPA Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card className="border-l-4 border-l-indigo-600">
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <span className="text-xs font-semibold uppercase text-slate-500">Cumulative GPA</span>
              <p className="text-2xl font-bold text-slate-900 mt-1">{cgpa.toFixed(2)} / 4.00</p>
            </div>
            <GraduationCap className="w-7 h-7 text-indigo-600" />
          </CardContent>
        </Card>
        <Card className="border-l-4 border-l-emerald-600">
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <span className="text-xs font-semibold uppercase text-slate-500">Semester GPA</span>
              <p className="text-2xl font-bold text-slate-900 mt-1">
                {currentTerm ? currentTerm.semesterGpa.toFixed(2) : "0.00"}
              </p>
            </div>
            <Award className="w-7 h-7 text-emerald-600" />
          </CardContent>
        </Card>
        <Card className="border-l-4 border-l-sky-600">
          <CardContent className="p-5 flex items-center justify-between">
            <div>
              <span className="text-xs font-semibold uppercase text-slate-500">Earned Credits</span>
              <p className="text-2xl font-bold text-slate-900 mt-1">{totalEarnedCredits} hrs</p>
            </div>
            <BookOpen className="w-7 h-7 text-sky-600" />
          </CardContent>
        </Card>
      </div>

      {currentTerm && (
        <Card>
          <CardHeader className="bg-slate-900 text-white rounded-t-xl">
            <CardTitle className="text-white">{currentTerm.label}</CardTitle>
          </CardHeader>
          <CardContent className="p-0 overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead className="bg-slate-100 text-slate-700 border-b border-slate-200">
                <tr>
                  <th className="p-3.5">#</th>
                  <th className="p-3.5">Code</th>
                  <th className="p-3.5">Subject Name</th>
                  <th className="p-3.5">Credits</th>
                  <th className="p-3.5">Sheets (/20)</th>
                  <th className="p-3.5">Midterm (/20)</th>
                  <th className="p-3.5">Final (/60)</th>
                  <th className="p-3.5">Total (/100)</th>
                  <th className="p-3.5">Grade</th>
                  <th className="p-3.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {currentTerm.courses.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="p-8 text-center text-slate-400">
                      No courses recorded for this semester yet.
                    </td>
                  </tr>
                ) : (
                  currentTerm.courses.map((c, idx) => (
                    <tr key={c.id} className="hover:bg-slate-50">
                      <td className="p-3.5 text-slate-500">{idx + 1}</td>
                      <td className="p-3.5 font-bold text-slate-900">{c.code}</td>
                      <td className="p-3.5 font-medium text-slate-800">{c.name}</td>
                      <td className="p-3.5 text-slate-600">{c.creditHours}</td>
                      <td className="p-3.5 text-slate-600">{c.sheetScore ?? "-"}</td>
                      <td className="p-3.5 text-slate-600">{c.midtermScore ?? "-"}</td>
                      <td className="p-3.5 text-slate-600">{c.finalExamScore ?? "-"}</td>
                      <td className="p-3.5 font-semibold text-slate-900">
                        {c.totalScore !== null ? `${c.totalScore}/100` : "-"}
                      </td>
                      <td className="p-3.5 font-bold text-indigo-700">{c.letterGrade ?? "-"}</td>
                      <td className="p-3.5">
                        <Badge
                          variant={
                            c.status === "COMPLETED"
                              ? "emerald"
                              : c.status === "FAILED"
                              ? "rose"
                              : "sky"
                          }
                        >
                          {c.status === "COMPLETED"
                            ? "Pass"
                            : c.status === "FAILED"
                            ? "Fail"
                            : "In Progress"}
                        </Badge>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
