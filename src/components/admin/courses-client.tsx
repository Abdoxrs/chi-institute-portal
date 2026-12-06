"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Modal } from "@/components/ui/modal";
import {
  deleteCourseAdminAction,
  upsertCourseAdminAction,
} from "@/actions/admin.actions";

export interface AdminCourseRow {
  id: string;
  code: string;
  name: string;
  description: string | null;
  creditHours: number;
  academicYear: number;
  semesterNumber: number;
  doctorId: string;
  doctorName: string;
  enrolledCount: number;
}

export function AdminCoursesClient({
  courses,
  doctors,
}: {
  courses: AdminCourseRow[];
  doctors: Array<{ id: string; name: string }>;
}) {
  const router = useRouter();
  const [yearFilter, setYearFilter] = React.useState<number>(0);
  const [modalOpen, setModalOpen] = React.useState(false);
  const [editingId, setEditingId] = React.useState<string | undefined>(undefined);

  const [code, setCode] = React.useState("");
  const [name, setName] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [creditHours, setCreditHours] = React.useState(3);
  const [academicYear, setAcademicYear] = React.useState(1);
  const [semesterNumber, setSemesterNumber] = React.useState(1);
  const [doctorId, setDoctorId] = React.useState(doctors[0]?.id ?? "");
  const [saving, setSaving] = React.useState(false);

  function openCreate() {
    setEditingId(undefined);
    setCode("");
    setName("");
    setDescription("");
    setCreditHours(3);
    setAcademicYear(1);
    setSemesterNumber(1);
    setDoctorId(doctors[0]?.id ?? "");
    setModalOpen(true);
  }

  function openEdit(c: AdminCourseRow) {
    setEditingId(c.id);
    setCode(c.code);
    setName(c.name);
    setDescription(c.description ?? "");
    setCreditHours(c.creditHours);
    setAcademicYear(c.academicYear);
    setSemesterNumber(c.semesterNumber);
    setDoctorId(c.doctorId);
    setModalOpen(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    const res = await upsertCourseAdminAction({
      id: editingId,
      code,
      name,
      description,
      creditHours: Number(creditHours),
      academicYear: Number(academicYear),
      semesterNumber: Number(semesterNumber),
      doctorId,
    });
    setSaving(false);
    if (res.error) toast.error(res.error);
    else {
      toast.success(res.success);
      setModalOpen(false);
      router.refresh();
    }
  }

  async function handleDelete(id: string) {
    const res = await deleteCourseAdminAction(id);
    if (res.error) toast.error(res.error);
    else {
      toast.success(res.success);
      router.refresh();
    }
  }

  const filtered =
    yearFilter === 0 ? courses : courses.filter((c) => c.academicYear === yearFilter);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Curriculum & Course Management</h1>
          <p className="text-sm text-slate-500">
            Create/edit courses across Academic Years 1–4 and assign faculty doctors
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={yearFilter}
            onChange={(e) => setYearFilter(Number(e.target.value))}
            className="px-3.5 py-2 border border-slate-300 rounded-xl bg-white text-sm font-medium"
          >
            <option value={0}>All Years ({courses.length})</option>
            <option value={1}>Year 1</option>
            <option value={2}>Year 2</option>
            <option value={3}>Year 3</option>
            <option value={4}>Year 4</option>
          </select>
          <Button variant="secondary" onClick={openCreate}>
            <Plus className="w-4 h-4" />
            Add Course
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader className="bg-slate-900 text-white rounded-t-xl">
          <CardTitle className="text-white">CS Curriculum ({filtered.length} Courses)</CardTitle>
        </CardHeader>
        <CardContent className="p-0 overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead className="bg-slate-100 text-slate-700 border-b border-slate-200">
              <tr>
                <th className="p-3.5">Code</th>
                <th className="p-3.5">Course Name</th>
                <th className="p-3.5">Term</th>
                <th className="p-3.5">Credits</th>
                <th className="p-3.5">Assigned Doctor</th>
                <th className="p-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((c) => (
                <tr key={c.id} className="hover:bg-slate-50">
                  <td className="p-3.5 font-bold text-slate-900">{c.code}</td>
                  <td className="p-3.5 font-medium text-slate-800">{c.name}</td>
                  <td className="p-3.5">
                    <Badge variant="indigo">
                      Y{c.academicYear} • S{c.semesterNumber}
                    </Badge>
                  </td>
                  <td className="p-3.5 text-slate-600">{c.creditHours} hrs</td>
                  <td className="p-3.5 text-slate-700">{c.doctorName}</td>
                  <td className="p-3.5 text-right space-x-2">
                    <Button size="sm" variant="outline" onClick={() => openEdit(c)}>
                      <Pencil className="w-3.5 h-3.5" />
                    </Button>
                    <Button size="sm" variant="danger" onClick={() => handleDelete(c.id)}>
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? "Edit Course" : "Create New Course"}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Course Code</label>
              <input
                type="text"
                required
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="CS350"
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Credit Hours</label>
              <input
                type="number"
                min={1}
                max={6}
                required
                value={creditHours}
                onChange={(e) => setCreditHours(Number(e.target.value))}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Course Name</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Academic Year</label>
              <select
                value={academicYear}
                onChange={(e) => setAcademicYear(Number(e.target.value))}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              >
                <option value={1}>Year 1</option>
                <option value={2}>Year 2</option>
                <option value={3}>Year 3</option>
                <option value={4}>Year 4</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Semester</label>
              <select
                value={semesterNumber}
                onChange={(e) => setSemesterNumber(Number(e.target.value))}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
              >
                <option value={1}>Semester 1</option>
                <option value={2}>Semester 2</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Assigned Doctor</label>
            <select
              value={doctorId}
              onChange={(e) => setDoctorId(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
            >
              {doctors.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Description</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
            />
          </div>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="secondary" disabled={saving}>
              {saving ? "Saving..." : "Save Course"}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
