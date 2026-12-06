"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { KeyRound, Lock, Unlock } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Modal } from "@/components/ui/modal";
import {
  resetUserPasswordAdminAction,
  unlockStudentRegistrationAction,
} from "@/actions/admin.actions";

export interface AdminUserRow {
  id: string;
  academicId: string;
  name: string;
  email: string;
  role: string;
  subtitle: string;
  studentTerm: {
    academicYear: number;
    currentSemester: number;
    isLocked: boolean;
  } | null;
}

export function AdminUsersClient({ users }: { users: AdminUserRow[] }) {
  const router = useRouter();
  const [filter, setFilter] = React.useState<"ALL" | "STUDENT" | "DOCTOR" | "ADMIN">("ALL");
  const [resetTarget, setResetTarget] = React.useState<AdminUserRow | null>(null);
  const [newPassword, setNewPassword] = React.useState("Chi@2026");
  const [busyId, setBusyId] = React.useState<string | null>(null);

  const filtered = filter === "ALL" ? users : users.filter((u) => u.role === filter);

  async function handleUnlock(u: AdminUserRow) {
    if (!u.studentTerm) return;
    setBusyId(u.id);
    const res = await unlockStudentRegistrationAction({
      studentId: u.id,
      academicYear: u.studentTerm.academicYear,
      semesterNumber: u.studentTerm.currentSemester,
    });
    setBusyId(null);
    if (res.error) toast.error(res.error);
    else {
      toast.success(res.success);
      router.refresh();
    }
  }

  async function handleResetPassword(e: React.FormEvent) {
    e.preventDefault();
    if (!resetTarget) return;
    setBusyId(resetTarget.id);
    const res = await resetUserPasswordAdminAction({
      userId: resetTarget.id,
      newPassword,
    });
    setBusyId(null);
    if (res.error) toast.error(res.error);
    else {
      toast.success(res.success);
      setResetTarget(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">User & Registration Lock Control</h1>
          <p className="text-sm text-slate-500">
            Manage the 14 institute accounts, reset passwords, or unlock student course registrations
          </p>
        </div>

        <div className="flex gap-1.5">
          {(["ALL", "STUDENT", "DOCTOR", "ADMIN"] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilter(tab)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition ${
                filter === tab
                  ? "bg-slate-900 text-white"
                  : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      <Card>
        <CardHeader className="bg-slate-900 text-white rounded-t-xl">
          <CardTitle className="text-white">Institute Directory ({filtered.length})</CardTitle>
        </CardHeader>
        <CardContent className="p-0 overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead className="bg-slate-100 text-slate-700 border-b border-slate-200">
              <tr>
                <th className="p-3.5">Academic ID</th>
                <th className="p-3.5">Name</th>
                <th className="p-3.5">Role</th>
                <th className="p-3.5">Details</th>
                <th className="p-3.5">Registration Lock</th>
                <th className="p-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((u) => (
                <tr key={u.id} className="hover:bg-slate-50">
                  <td className="p-3.5 font-mono font-semibold text-slate-800">{u.academicId}</td>
                  <td className="p-3.5">
                    <p className="font-semibold text-slate-900">{u.name}</p>
                    <p className="text-xs text-slate-400">{u.email}</p>
                  </td>
                  <td className="p-3.5">
                    <Badge
                      variant={
                        u.role === "ADMIN" ? "indigo" : u.role === "DOCTOR" ? "emerald" : "sky"
                      }
                    >
                      {u.role}
                    </Badge>
                  </td>
                  <td className="p-3.5 text-xs text-slate-600">{u.subtitle}</td>
                  <td className="p-3.5">
                    {u.studentTerm ? (
                      u.studentTerm.isLocked ? (
                        <Badge variant="amber">
                          <Lock className="w-3 h-3 mr-1" />
                          Locked
                        </Badge>
                      ) : (
                        <Badge variant="emerald">Unlocked</Badge>
                      )
                    ) : (
                      <span className="text-xs text-slate-400">N/A</span>
                    )}
                  </td>
                  <td className="p-3.5 text-right space-x-2">
                    {u.studentTerm?.isLocked && (
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={busyId === u.id}
                        onClick={() => handleUnlock(u)}
                      >
                        <Unlock className="w-3.5 h-3.5" />
                        Unlock
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setResetTarget(u);
                        setNewPassword("Chi@2026");
                      }}
                    >
                      <KeyRound className="w-3.5 h-3.5" />
                      Reset Password
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>

      <Modal
        open={Boolean(resetTarget)}
        onClose={() => setResetTarget(null)}
        title="Reset User Password"
        description={resetTarget ? `${resetTarget.name} (${resetTarget.academicId})` : ""}
      >
        <form onSubmit={handleResetPassword} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase text-slate-500 mb-1">
              New Password
            </label>
            <input
              type="text"
              required
              minLength={6}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full px-3.5 py-2 border border-slate-300 rounded-lg text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => setResetTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" disabled={busyId === resetTarget?.id}>
              Confirm Reset
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
