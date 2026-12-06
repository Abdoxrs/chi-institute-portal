"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowLeft, GraduationCap, KeyRound, Mail } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

export default function ForgotPasswordPage() {
  const [email, setEmail] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [demoResetUrl, setDemoResetUrl] = React.useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setDemoResetUrl(null);
    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || "Failed to generate reset link");
      } else {
        toast.success(data.message);
        if (data.demoResetUrl) {
          setDemoResetUrl(data.demoResetUrl);
        }
      }
    } catch {
      toast.error("Network error");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl border border-slate-200 max-w-md w-full p-8">
        <div className="flex items-center gap-2.5 mb-6">
          <div className="w-9 h-9 rounded-xl bg-slate-900 text-white flex items-center justify-center">
            <GraduationCap className="w-5 h-5" />
          </div>
          <span className="text-lg font-bold text-slate-900">CHI Institute</span>
        </div>

        <h1 className="text-2xl font-bold text-slate-900 mb-1">Forgot Password</h1>
        <p className="text-sm text-slate-500 mb-6">
          Enter your registered institute email to generate a secure reset token.
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
              Email Address
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="basmala@chi.edu.eg"
                className="w-full pl-10 pr-4 py-2.5 border border-slate-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          <Button type="submit" className="w-full" disabled={loading}>
            <KeyRound className="w-4 h-4" />
            {loading ? "Generating..." : "Send Reset Link"}
          </Button>
        </form>

        {demoResetUrl && (
          <div className="mt-5 p-4 rounded-xl bg-indigo-50 border border-indigo-200 text-sm">
            <p className="font-semibold text-indigo-900 mb-1">Offline Demo Reset Link Ready:</p>
            <Link
              href={demoResetUrl}
              className="text-indigo-700 underline break-all font-medium"
            >
              Click here to open Reset Password page →
            </Link>
          </div>
        )}

        <div className="mt-6 pt-4 border-t border-slate-100">
          <Link
            href="/login"
            className="text-sm text-slate-600 hover:text-slate-900 inline-flex items-center gap-1.5 font-medium"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Login
          </Link>
        </div>
      </div>
    </div>
  );
}
