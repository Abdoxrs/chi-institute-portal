"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Bell, Download, FileText, Plus, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  addMaterialAction,
  deleteMaterialAction,
  postAnnouncementAction,
} from "@/actions/doctor.actions";

export interface DoctorCourseMaterialView {
  id: string;
  code: string;
  name: string;
  academicYear: number;
  semesterNumber: number;
  enrolledCount: number;
  materials: Array<{
    id: string;
    type: string;
    title: string;
    fileName: string;
    fileUrl: string;
  }>;
  announcements: Array<{
    id: string;
    title: string;
    content: string;
    createdAt: string;
  }>;
}

export function DoctorCoursesClient({ courses }: { courses: DoctorCourseMaterialView[] }) {
  const router = useRouter();
  const [selectedCourseId, setSelectedCourseId] = React.useState(courses[0]?.id ?? "");
  const course = courses.find((c) => c.id === selectedCourseId) ?? courses[0];

  const [matType, setMatType] = React.useState<"LECTURE" | "SHEET">("LECTURE");
  const [matTitle, setMatTitle] = React.useState("");
  const [uploading, setUploading] = React.useState(false);

  const [annTitle, setAnnTitle] = React.useState("");
  const [annContent, setAnnContent] = React.useState("");
  const [postingAnn, setPostingAnn] = React.useState(false);

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file || !course) return;
    const title = matTitle.trim() || file.name.replace(/\.[^.]+$/, "");

    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("folder", matType === "LECTURE" ? "lectures" : "sheets");
      const uploadRes = await fetch("/api/upload", { method: "POST", body: fd });
      const uploadData = await uploadRes.json();
      if (!uploadRes.ok) {
        toast.error(uploadData.error || "Upload failed");
        setUploading(false);
        return;
      }

      const saveRes = await addMaterialAction({
        courseId: course.id,
        type: matType,
        title,
        fileName: uploadData.fileName,
        fileUrl: uploadData.fileUrl,
        fileSize: uploadData.fileSize,
      });

      if (saveRes.error) {
        toast.error(saveRes.error);
      } else {
        toast.success(saveRes.success);
        setMatTitle("");
        router.refresh();
      }
    } catch {
      toast.error("Failed to upload material");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  async function handleDeleteMaterial(id: string) {
    const res = await deleteMaterialAction(id);
    if (res.error) toast.error(res.error);
    else {
      toast.success(res.success);
      router.refresh();
    }
  }

  async function handlePostAnnouncement(e: React.FormEvent) {
    e.preventDefault();
    if (!course) return;
    setPostingAnn(true);
    const res = await postAnnouncementAction({
      courseId: course.id,
      title: annTitle,
      content: annContent,
    });
    setPostingAnn(false);
    if (res.error) {
      toast.error(res.error);
    } else {
      toast.success(res.success);
      setAnnTitle("");
      setAnnContent("");
      router.refresh();
    }
  }

  if (!course) {
    return <p className="text-slate-500">No assigned courses found.</p>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Courses, Materials & Announcements</h1>
          <p className="text-sm text-slate-500">
            Upload real Lecture & Sheet PDFs and broadcast updates to enrolled students
          </p>
        </div>

        <select
          value={course.id}
          onChange={(e) => setSelectedCourseId(e.target.value)}
          className="px-4 py-2 border border-slate-300 rounded-xl bg-white text-sm font-semibold text-slate-800 shadow-xs"
        >
          {courses.map((c) => (
            <option key={c.id} value={c.id}>
              {c.code} — {c.name} (Y{c.academicYear}S{c.semesterNumber})
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Upload + List Materials */}
        <Card className="lg:col-span-7">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <Badge variant="indigo">{course.code}</Badge>
              <CardTitle className="mt-1">{course.name} — Materials</CardTitle>
            </div>
            <span className="text-xs text-slate-500">{course.enrolledCount} Enrolled</span>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Upload New Material (PDF / Document)
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <select
                  value={matType}
                  onChange={(e) => setMatType(e.target.value as "LECTURE" | "SHEET")}
                  className="px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
                >
                  <option value="LECTURE">Lecture PDF</option>
                  <option value="SHEET">Sheet / Assignment PDF</option>
                </select>
                <input
                  type="text"
                  value={matTitle}
                  onChange={(e) => setMatTitle(e.target.value)}
                  placeholder="Material title (optional)"
                  className="sm:col-span-2 px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
                />
              </div>
              <label className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer transition">
                <Upload className="w-4 h-4" />
                {uploading ? "Uploading..." : "Select PDF & Upload"}
                <input
                  type="file"
                  accept=".pdf,.doc,.docx,.zip"
                  className="hidden"
                  disabled={uploading}
                  onChange={handleFileUpload}
                />
              </label>
            </div>

            <div className="space-y-2.5">
              {course.materials.length === 0 ? (
                <p className="text-sm text-slate-400 py-4 text-center">No materials uploaded yet.</p>
              ) : (
                course.materials.map((m) => (
                  <div
                    key={m.id}
                    className="flex items-center justify-between gap-3 p-3 rounded-xl border border-slate-200"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <FileText className="w-4 h-4 text-indigo-600 shrink-0" />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <Badge variant={m.type === "LECTURE" ? "sky" : "emerald"}>
                            {m.type}
                          </Badge>
                          <span className="text-sm font-semibold text-slate-900 truncate">
                            {m.title}
                          </span>
                        </div>
                        <p className="text-xs text-slate-400 truncate mt-0.5">{m.fileName}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <a
                        href={`/api/files/download?path=${encodeURIComponent(m.fileUrl)}&name=${encodeURIComponent(m.fileName)}`}
                      >
                        <Button size="sm" variant="outline">
                          <Download className="w-3.5 h-3.5" />
                        </Button>
                      </a>
                      <Button
                        size="sm"
                        variant="danger"
                        onClick={() => handleDeleteMaterial(m.id)}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>

        {/* Course Announcements */}
        <Card className="lg:col-span-5">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Bell className="w-4 h-4 text-indigo-600" />
              Course Announcements
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            <form onSubmit={handlePostAnnouncement} className="space-y-3">
              <input
                type="text"
                required
                value={annTitle}
                onChange={(e) => setAnnTitle(e.target.value)}
                placeholder="Announcement title"
                className="w-full px-3.5 py-2 border border-slate-300 rounded-lg text-sm"
              />
              <textarea
                rows={3}
                required
                value={annContent}
                onChange={(e) => setAnnContent(e.target.value)}
                placeholder="Message to students..."
                className="w-full px-3.5 py-2 border border-slate-300 rounded-lg text-sm"
              />
              <Button type="submit" size="sm" variant="secondary" disabled={postingAnn}>
                <Plus className="w-4 h-4" />
                {postingAnn ? "Posting..." : "Post Announcement"}
              </Button>
            </form>

            <div className="space-y-2.5 max-h-80 overflow-y-auto pt-2 border-t border-slate-100">
              {course.announcements.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-4">No announcements yet.</p>
              ) : (
                course.announcements.map((a) => (
                  <div key={a.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                    <p className="text-sm font-bold text-slate-900">{a.title}</p>
                    <p className="text-xs text-slate-600 mt-1">{a.content}</p>
                    <p className="text-[11px] text-slate-400 mt-1.5">
                      {new Date(a.createdAt).toLocaleString()}
                    </p>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
