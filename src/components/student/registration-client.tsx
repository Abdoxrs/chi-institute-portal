"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, CheckCircle2, Lock, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Modal } from "@/components/ui/modal";
import {
  lockSemesterRegistrationAction,
  toggleCourseRegistrationAction,
} from "@/actions/student.actions";

export interface RegistrationCourseItem {
  id: string;
  code: string;
  name: string;
  creditHours: number;
  doctorName: string;
  schedulePreview: string;
  isRegistered: boolean;
}

export function RegistrationClient({
  termLabel,
  courses,
  isLocked,
  lockedAt,
}: {
  termLabel: string;
  courses: RegistrationCourseItem[];
  isLocked: boolean;
  lockedAt: string | null;
}) {
  const router = useRouter();
  const [busyId, setBusyId] = React.useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = React.useState(false);
  const [locking, setLocking] = React.useState(false);

  const registeredCourses = courses.filter((c) => c.isRegistered);
  const totalCredits = registeredCourses.reduce((sum, c) => sum + c.creditHours, 0);

  async function handleToggle(courseId: string) {
    setBusyId(courseId);
    const res = await toggleCourseRegistrationAction(courseId);
    setBusyId(null);
    if (res.error) {
      toast.error(res.error);
    } else {
      toast.success(res.success);
      router.refresh();
    }
  }

  async function handleLock() {
    setLocking(true);
    const res = await lockSemesterRegistrationAction();
    setLocking(false);
    if (res.error) {
      toast.error(res.error);
    } else {
      toast.success(res.success);
      setConfirmOpen(false);
      router.refresh();
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Course Registration</h1>
          <p className="text-sm text-slate-500">{termLabel} — Computer Science Department</p>
        </div>

        <div className="flex items-center gap-3">
          <div className="px-4 py-2 rounded-xl bg-white border border-slate-200 text-sm">
            Selected Credits: <strong className="text-indigo-600">{totalCredits} hrs</strong>
          </div>
          {!isLocked && (
            <Button
              variant="secondary"
              disabled={registeredCourses.length === 0}
              onClick={() => setConfirmOpen(true)}
            >
              <Lock className="w-4 h-4" />
              Confirm & Lock Registration
            </Button>
          )}
        </div>
      </div>

      {isLocked ? (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex items-start gap-3">
          <Lock className="w-5 h-5 text-emerald-700 mt-0.5 shrink-0" />
          <div>
            <p className="text-sm font-bold text-emerald-900">
              Registration Permanently Locked for {termLabel}
            </p>
            <p className="text-xs text-emerald-700 mt-0.5">
              Confirmed on {lockedAt ? new Date(lockedAt).toLocaleString() : "record"}. Adding or
              dropping courses is disabled. Only an Institute Admin can unlock your registration.
            </p>
          </div>
        </div>
      ) : (
        <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-amber-600 mt-0.5 shrink-0" />
          <div>
            <p className="text-sm font-bold text-amber-900">One-Time Registration Lock Policy</p>
            <p className="text-xs text-amber-800 mt-0.5">
              Select your courses below, verify total credit hours, and click{" "}
              <strong>Confirm & Lock Registration</strong>. Once locked, courses cannot be changed
              without Admin approval.
            </p>
          </div>
        </div>
      )}

      <Card>
        <CardHeader className="bg-slate-900 text-white rounded-t-xl">
          <CardTitle className="text-white">Available Semester Courses</CardTitle>
        </CardHeader>
        <CardContent className="p-0 overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead className="bg-slate-100 text-slate-700 border-b border-slate-200">
              <tr>
                <th className="p-4">Code</th>
                <th className="p-4">Course Name</th>
                <th className="p-4">Credits</th>
                <th className="p-4">Instructor</th>
                <th className="p-4">Schedule Preview</th>
                <th className="p-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {courses.map((c) => (
                <tr key={c.id} className="hover:bg-slate-50/70">
                  <td className="p-4 font-bold text-slate-900">{c.code}</td>
                  <td className="p-4 font-medium text-slate-800">{c.name}</td>
                  <td className="p-4 text-slate-600">{c.creditHours} hrs</td>
                  <td className="p-4 text-slate-600">{c.doctorName}</td>
                  <td className="p-4 text-xs text-slate-500">{c.schedulePreview}</td>
                  <td className="p-4 text-right">
                    {isLocked ? (
                      c.isRegistered ? (
                        <Badge variant="emerald">Registered & Locked</Badge>
                      ) : (
                        <Badge variant="default">Not Enrolled</Badge>
                      )
                    ) : c.isRegistered ? (
                      <Button
                        size="sm"
                        variant="danger"
                        disabled={busyId === c.id}
                        onClick={() => handleToggle(c.id)}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Drop
                      </Button>
                    ) : (
                      <Button
                        size="sm"
                        variant="primary"
                        disabled={busyId === c.id}
                        onClick={() => handleToggle(c.id)}
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Select
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>

      <Card className="border-emerald-200">
        <CardHeader className="bg-emerald-800 text-white rounded-t-xl flex flex-row items-center justify-between">
          <CardTitle className="text-white">
            Selected Courses Summary ({registeredCourses.length})
          </CardTitle>
          <span className="text-xs font-semibold bg-emerald-950/60 px-3 py-1 rounded-full">
            {totalCredits} Credit Hours
          </span>
        </CardHeader>
        <CardContent className="p-0 overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead className="bg-slate-100 text-slate-700 border-b border-slate-200">
              <tr>
                <th className="p-4">#</th>
                <th className="p-4">Code</th>
                <th className="p-4">Course Name</th>
                <th className="p-4">Instructor</th>
                <th className="p-4">Credits</th>
                <th className="p-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {registeredCourses.length === 0 ? (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-slate-400">
                    No courses selected yet. Click &quot;Select&quot; on courses above to build your semester schedule.
                  </td>
                </tr>
              ) : (
                registeredCourses.map((c, idx) => (
                  <tr key={c.id}>
                    <td className="p-4 text-slate-500">{idx + 1}</td>
                    <td className="p-4 font-bold text-slate-900">{c.code}</td>
                    <td className="p-4 text-slate-800">{c.name}</td>
                    <td className="p-4 text-slate-600">{c.doctorName}</td>
                    <td className="p-4 text-slate-600">{c.creditHours} hrs</td>
                    <td className="p-4">
                      <Badge variant={isLocked ? "emerald" : "sky"}>
                        {isLocked ? "Locked" : "Pending Confirmation"}
                      </Badge>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </CardContent>
      </Card>

      <Modal
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        title="Confirm & Lock Course Registration"
        description="Please review your selected courses carefully before finalizing."
      >
        <div className="space-y-4">
          <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
            <strong>Warning:</strong> Once locked, you cannot add or drop courses for{" "}
            <strong>{termLabel}</strong>. Only an Institute Admin can unlock your registration.
          </div>

          <div className="space-y-1.5 text-sm">
            {registeredCourses.map((c) => (
              <div
                key={c.id}
                className="flex items-center justify-between py-1.5 border-b border-slate-100"
              >
                <span className="font-medium text-slate-800">
                  {c.code} — {c.name}
                </span>
                <span className="text-slate-500">{c.creditHours} hrs</span>
              </div>
            ))}
            <div className="flex items-center justify-between pt-2 font-bold text-slate-900">
              <span>Total Credit Hours</span>
              <span>{totalCredits} hrs</span>
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <Button variant="outline" onClick={() => setConfirmOpen(false)}>
              Cancel
            </Button>
            <Button variant="success" onClick={handleLock} disabled={locking}>
              <CheckCircle2 className="w-4 h-4" />
              {locking ? "Locking..." : "Confirm & Lock Permanently"}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
