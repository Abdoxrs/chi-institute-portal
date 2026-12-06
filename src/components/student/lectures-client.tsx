"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  Clock,
  Download,
  FileText,
  Lock,
  MessageSquare,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { submitSheetAction } from "@/actions/student.actions";

export interface StudentMaterialItem {
  id: string;
  type: string;
  title: string;
  fileName: string;
  fileUrl: string;
  submission: {
    id: string;
    fileName: string;
    fileUrl: string;
    status: string;
    grade: number | null;
    maxGrade: number;
    feedback: string | null;
    submittedAt: string;
  } | null;
}

export interface StudentCourseMaterials {
  courseId: string;
  code: string;
  name: string;
  doctorName: string;
  materials: StudentMaterialItem[];
}

export function LecturesClient({ courses }: { courses: StudentCourseMaterials[] }) {
  const router = useRouter();
  const [uploadingId, setUploadingId] = React.useState<string | null>(null);

  async function handleUploadSolution(
    materialId: string,
    courseId: string,
    e: React.ChangeEvent<HTMLInputElement>
  ) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingId(materialId);

    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("folder", "submissions");
      const uploadRes = await fetch("/api/upload", { method: "POST", body: fd });
      const uploadData = await uploadRes.json();
      if (!uploadRes.ok) {
        toast.error(uploadData.error || "Upload failed");
        setUploadingId(null);
        return;
      }

      const saveRes = await submitSheetAction({
        materialId,
        courseId,
        fileName: uploadData.fileName,
        fileUrl: uploadData.fileUrl,
        fileSize: uploadData.fileSize,
      });

      if (saveRes.error) {
        toast.error(saveRes.error);
      } else {
        toast.success(saveRes.success);
        router.refresh();
      }
    } catch {
      toast.error("Failed to upload sheet solution");
    } finally {
      setUploadingId(null);
    }
  }

  if (courses.length === 0) {
    return (
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Lectures & Sheets Hub</h1>
          <p className="text-sm text-slate-500">Download course PDFs and upload sheet solutions</p>
        </div>
        <EmptyState
          icon={<Lock className="w-7 h-7" />}
          title="No Registered Courses Yet"
          description="Register for your current semester courses first so their lecture slides and assignment sheets appear here."
          action={
            <Link href="/student/registration">
              <Button>Go to Course Registration</Button>
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Lectures & Sheets Hub</h1>
        <p className="text-sm text-slate-500">
          Download lecture notes & sheets, upload completed solutions, and review instructor feedback
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {courses.map((course) => {
          const lectures = course.materials.filter((m) => m.type === "LECTURE");
          const sheets = course.materials.filter((m) => m.type === "SHEET");

          return (
            <Card key={course.courseId} className="border-t-4 border-t-indigo-600">
              <CardHeader className="flex flex-row items-start justify-between gap-2">
                <div>
                  <Badge variant="indigo">{course.code}</Badge>
                  <CardTitle className="mt-2 text-lg">{course.name}</CardTitle>
                  <p className="text-xs text-slate-500 mt-0.5">Instructor: {course.doctorName}</p>
                </div>
              </CardHeader>
              <CardContent className="space-y-5">
                {/* Lectures */}
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                    Lecture Materials ({lectures.length})
                  </h4>
                  {lectures.length === 0 ? (
                    <p className="text-xs text-slate-400">No lectures uploaded yet.</p>
                  ) : (
                    <div className="space-y-2">
                      {lectures.map((lec) => (
                        <div
                          key={lec.id}
                          className="flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-50 border border-slate-200"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <FileText className="w-4 h-4 text-indigo-600 shrink-0" />
                            <div className="min-w-0">
                              <p className="text-sm font-semibold text-slate-800 truncate">
                                {lec.title}
                              </p>
                              <p className="text-xs text-slate-400 truncate">{lec.fileName}</p>
                            </div>
                          </div>
                          <a
                            href={`/api/files/download?path=${encodeURIComponent(lec.fileUrl)}&name=${encodeURIComponent(lec.fileName)}`}
                          >
                            <Button size="sm" variant="primary">
                              <Download className="w-3.5 h-3.5" />
                              PDF
                            </Button>
                          </a>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Sheets */}
                <div>
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                    Sheets & Submissions ({sheets.length})
                  </h4>
                  {sheets.length === 0 ? (
                    <p className="text-xs text-slate-400">No sheets assigned yet.</p>
                  ) : (
                    <div className="space-y-3">
                      {sheets.map((sheet) => {
                        const sub = sheet.submission;
                        const isGraded = sub?.status === "GRADED";
                        return (
                          <div
                            key={sheet.id}
                            className="p-3.5 rounded-xl border border-slate-200 bg-white space-y-3"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="min-w-0">
                                <p className="text-sm font-semibold text-slate-900 truncate">
                                  {sheet.title}
                                </p>
                                <p className="text-xs text-slate-400 truncate">{sheet.fileName}</p>
                              </div>
                              <a
                                href={`/api/files/download?path=${encodeURIComponent(sheet.fileUrl)}&name=${encodeURIComponent(sheet.fileName)}`}
                              >
                                <Button size="sm" variant="success">
                                  <Download className="w-3.5 h-3.5" />
                                  Sheet
                                </Button>
                              </a>
                            </div>

                            <div className="pt-2.5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-2 text-xs">
                                {isGraded ? (
                                  <Badge variant="emerald">
                                    <CheckCircle2 className="w-3 h-3 mr-1" />
                                    Graded: {sub.grade}/{sub.maxGrade}
                                  </Badge>
                                ) : sub ? (
                                  <Badge variant="sky">
                                    <CheckCircle2 className="w-3 h-3 mr-1" />
                                    Submitted ({sub.fileName})
                                  </Badge>
                                ) : (
                                  <Badge variant="amber">
                                    <Clock className="w-3 h-3 mr-1" />
                                    Pending Submission
                                  </Badge>
                                )}
                              </div>

                              {!isGraded && (
                                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold cursor-pointer transition">
                                  <Upload className="w-3.5 h-3.5" />
                                  {uploadingId === sheet.id
                                    ? "Uploading..."
                                    : sub
                                    ? "Re-upload Solution"
                                    : "Upload Solution"}
                                  <input
                                    type="file"
                                    accept=".pdf,.doc,.docx,.zip"
                                    className="hidden"
                                    disabled={uploadingId === sheet.id}
                                    onChange={(e) =>
                                      handleUploadSolution(sheet.id, course.courseId, e)
                                    }
                                  />
                                </label>
                              )}
                            </div>

                            {sub?.feedback && (
                              <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-100 text-xs text-emerald-900 flex items-start gap-2">
                                <MessageSquare className="w-3.5 h-3.5 mt-0.5 shrink-0 text-emerald-600" />
                                <span>
                                  <strong>Instructor Feedback:</strong> {sub.feedback}
                                </span>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
