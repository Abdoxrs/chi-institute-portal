"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { GraduationCap, KeyRound, Lock, Mail, Shield, Sparkles, UserCheck } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

const DEMO_PASSWORD = "Chi@2026";

export interface DemoAccountItem {
  academicId: string;
  name: string;
  email: string;
  role: string;
  tag: string;
}

export function LoginClient({
  demoAccounts,
  demoAccountsVisible = false,
}: {
  demoAccounts: DemoAccountItem[];
  demoAccountsVisible?: boolean;
}) {
  const router = useRouter();
  const [identifier, setIdentifier] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [demoFilter, setDemoFilter] = React.useState<"ALL" | "STUDENT" | "DOCTOR" | "ADMIN">("ALL");
  const [selectedDemoId, setSelectedDemoId] = React.useState<string | null>(null);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Invalid credentials");
      } else {
        toast.success(`Welcome back, ${data.user.name}`);
        router.push(data.redirectTo);
        router.refresh();
      }
    } catch {
      toast.error("Network error during sign-in");
    } finally {
      setLoading(false);
    }
  }

  function handleSelectDemoAccount(account: DemoAccountItem) {
    setIdentifier(account.academicId);
    setPassword(DEMO_PASSWORD);
    setSelectedDemoId(account.academicId);
  }

  const filteredDemos =
    demoFilter === "ALL"
      ? demoAccounts
      : demoAccounts.filter((a) => a.role === demoFilter);

  return (
    <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4 lg:p-8">
      <div className="w-full max-w-6xl grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Main Auth Card */}
        <div className="lg:col-span-7 bg-white rounded-2xl shadow-xl overflow-hidden border border-slate-200 flex flex-col md:flex-row">
          <div className="bg-slate-900 text-white p-8 md:w-5/12 flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-3 mb-6">
                <div className="w-10 h-10 rounded-xl bg-indigo-600 flex items-center justify-center">
                  <GraduationCap className="w-6 h-6 text-white" />
                </div>
                <span className="text-xl font-bold tracking-tight">CHI Institute</span>
              </div>
              <h1 className="text-2xl font-bold mb-3">Academic Portal</h1>
              <p className="text-sm text-slate-300 leading-relaxed">
                Welcome to CHI Institute Computer Science Department. Access course registration,
                lectures, timed online exams, timetables, and official transcripts.
              </p>
            </div>
            <div className="mt-8 pt-6 border-t border-slate-800 space-y-2 text-xs text-slate-400">
              <div className="flex items-center gap-2">
                <Shield className="w-4 h-4 text-emerald-400" />
                <span>Role-Based Access (Student • Doctor • Admin)</span>
              </div>
              {demoAccountsVisible && (
                <p>Default demo password: <code className="text-slate-200 font-mono">{DEMO_PASSWORD}</code></p>
              )}
            </div>
          </div>

          <div className="p-8 md:w-7/12 flex flex-col justify-center">
            <h2 className="text-2xl font-bold text-slate-900">Sign In</h2>
            <p className="text-sm text-slate-500 mt-1 mb-6">
              Enter your Academic ID or Email and password
            </p>

            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                  Academic ID or Email
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    type="text"
                    required
                    value={identifier}
                    onChange={(e) => {
                      setIdentifier(e.target.value);
                      setSelectedDemoId(null);
                    }}
                    placeholder="e.g. 2024030027 or DOC-101"
                    className="w-full pl-10 pr-4 py-2.5 border border-slate-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      setSelectedDemoId(null);
                    }}
                    placeholder="••••••••"
                    className="w-full pl-10 pr-4 py-2.5 border border-slate-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <Button type="submit" size="lg" className="w-full" disabled={loading}>
                {loading ? "Signing in..." : "Login to Portal"}
              </Button>
            </form>

            <div className="flex items-center justify-between text-sm mt-5 pt-4 border-t border-slate-100">
              <Link
                href="/forgot-password"
                className="text-indigo-600 hover:text-indigo-700 font-medium inline-flex items-center gap-1.5"
              >
                <KeyRound className="w-3.5 h-3.5" />
                Forgot Password?
              </Link>
              {demoAccountsVisible && (
                <span className="text-xs text-slate-400">
                  {demoAccounts.length} Scoped Demo Accounts
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Quick Demo Login Helper Card */}
        {demoAccountsVisible && (
        <div className="lg:col-span-5 bg-white rounded-2xl shadow-xl border border-slate-200 p-6 flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-3">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
                <Sparkles className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">Demo Accounts</h3>
                <p className="text-xs text-slate-500">Select an account to fill sign-in details</p>
              </div>
            </div>
          </div>

          <div className="flex gap-1.5 mb-3 flex-wrap">
            {(["ALL", "STUDENT", "DOCTOR", "ADMIN"] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setDemoFilter(tab)}
                className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
                  demoFilter === tab
                    ? "bg-slate-900 text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                }`}
              >
                {tab === "ALL" ? `All (${demoAccounts.length})` : tab}
              </button>
            ))}
          </div>

          <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
            {filteredDemos.length === 0 && (
              <p className="rounded-xl border border-dashed border-slate-300 p-4 text-center text-sm text-slate-500">
                No seeded demo accounts found.
              </p>
            )}
            {filteredDemos.map((acc) => (
              <button
                key={acc.academicId}
                type="button"
                disabled={loading}
                aria-label={`Fill sign-in details for ${acc.name}`}
                aria-pressed={selectedDemoId === acc.academicId}
                onClick={() => handleSelectDemoAccount(acc)}
                className={`w-full text-left p-2.5 rounded-xl border transition flex items-center justify-between gap-2 cursor-pointer group ${
                  selectedDemoId === acc.academicId
                    ? "border-indigo-500 bg-indigo-50/60"
                    : "border-slate-200 hover:border-indigo-400 hover:bg-indigo-50/40"
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-slate-900 truncate">
                      {acc.name}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-slate-500 mt-0.5">
                    <span className="font-mono">{acc.academicId}</span>
                    <span>•</span>
                    <span className="truncate">{acc.tag}</span>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Badge
                    variant={
                      acc.role === "ADMIN"
                        ? "indigo"
                        : acc.role === "DOCTOR"
                        ? "emerald"
                        : "sky"
                    }
                  >
                    {acc.role}
                  </Badge>
                  <UserCheck className="w-4 h-4 text-slate-400 group-hover:text-indigo-600" />
                </div>
              </button>
            ))}
          </div>
        </div>
        )}
      </div>
    </div>
  );
}
