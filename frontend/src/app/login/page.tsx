"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Bot,
  GraduationCap,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Users,
  ArrowRight,
  ExternalLink,
  Lock,
} from "lucide-react";
import { saveStoredUsn } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import type { AuthLoginResponse, UserRole } from "@/lib/types";

const STUDENT_USN_CHIPS = [
  { usn: "4AL23CS001", name: "Aarav", tag: "HIGH" },
  { usn: "4AL23CS014", name: "Diya", tag: "LOW" },
  { usn: "4AL23CS028", name: "Rohan", tag: "CRITICAL" },
  { usn: "4AL23CS035", name: "Ananya", tag: "MODERATE" },
  { usn: "4AL23CS042", name: "Karthik", tag: "LOW" },
  { usn: "4AL23CS055", name: "Neha", tag: "LOW" },
] as const;

export default function LoginPage() {
  const { loginWithIdentifier, demoLogin } = useAuth();
  const router = useRouter();

  const [identifier, setIdentifier] = useState("4AL23CS001");
  const [password, setPassword] = useState("demo1234");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const usnParam = params.get("usn");
    if (usnParam && usnParam.trim()) {
      setIdentifier(usnParam.trim().toUpperCase());
    }
  }, []);

  const routeAfterAuth = (res: AuthLoginResponse) => {
    if (res.role === "STUDENT" && res.usn) {
      saveStoredUsn(res.usn);
      router.push(`/student?usn=${encodeURIComponent(res.usn)}`);
      return;
    }
    router.push(res.redirect_to || `/${res.role.toLowerCase()}`);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await loginWithIdentifier(identifier.trim(), password);
      routeAfterAuth(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemo = async (role: UserRole, userId?: string, usn?: string) => {
    setError(null);
    setSubmitting(true);
    try {
      const res = await demoLogin(role, userId, usn);
      routeAfterAuth(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Demo login failed. Ensure FastAPI backend is running.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-900 flex items-center justify-center p-4 md:p-8">
      <div className="w-full max-w-6xl grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left Hero & 1-Click Demo Launchpad */}
        <div className="lg:col-span-7 bg-white/10 backdrop-blur-xl border border-white/15 rounded-3xl p-6 md:p-10 text-white flex flex-col justify-between shadow-2xl">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/20 border border-indigo-400/30 text-indigo-200 text-xs font-semibold tracking-wide mb-6">
              <Sparkles className="w-3.5 h-3.5" />
              AGENTIC AI &amp; AUTOMATION • ALVAS CAMPUS EDITION
            </div>

            <h1 className="text-3xl md:text-4xl font-bold tracking-tight leading-tight">
              CampusPulse AI
            </h1>
            <p className="mt-3 text-slate-300 text-sm md:text-base max-w-xl leading-relaxed">
              Smart School &amp; College Management with autonomous LangGraph workflows for Early Student
              Intervention, Smart Faculty Substitution, and 48h Deadline Nudging — governed by Human-in-the-Loop
              (HITL) bilingual approvals.
            </p>

            {/* 1-Click Demo Login Cards */}
            <div className="mt-8">
              <p className="text-xs font-semibold uppercase tracking-wider text-indigo-300 mb-3">
                1-Click Role Demo Login
              </p>

              <div className="grid grid-cols-1 gap-3">
                {/* Student Demo */}
                <div className="rounded-2xl bg-white/10 border border-white/15 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-white/15 transition">
                  <div className="flex items-start gap-3">
                    <div className="p-2.5 rounded-xl bg-sky-500/20 text-sky-300">
                      <GraduationCap className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-sm">Student Portal</span>
                        <span className="text-[11px] px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-200 border border-amber-400/30">
                          6 CSE 5A USNs Ready
                        </span>
                      </div>
                      <p className="text-xs text-slate-300 mt-0.5">
                        Aarav Kulkarni (4AL23CS001) • CSE Sem 5A • Language: Kannada (kn)
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => handleDemo("STUDENT", undefined, "4AL23CS014")}
                      className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-medium text-slate-200 transition"
                    >
                      Diya (Top)
                    </button>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => handleDemo("STUDENT", undefined, "4AL23CS001")}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-bold transition shadow-lg shadow-sky-500/20"
                    >
                      Enter Student
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Faculty Demo */}
                <div className="rounded-2xl bg-white/10 border border-white/15 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-white/15 transition">
                  <div className="flex items-start gap-3">
                    <div className="p-2.5 rounded-xl bg-emerald-500/20 text-emerald-300">
                      <Users className="w-5 h-5" />
                    </div>
                    <div>
                      <span className="font-semibold text-sm">Faculty Portal</span>
                      <p className="text-xs text-slate-300 mt-0.5">
                        Dr. Vikramaditya Nair (BCS502 Networks) • Attendance, Notes &amp; Leave Toggle
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => handleDemo("FACULTY", "20000000-0000-0000-0000-000000000001")}
                      className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-medium text-slate-200 transition"
                    >
                      Prof. Hegde
                    </button>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => handleDemo("FACULTY", "20000000-0000-0000-0000-000000000002")}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold transition shadow-lg shadow-emerald-500/20"
                    >
                      Enter Faculty
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Admin Demo */}
                <div className="rounded-2xl bg-white/10 border border-white/15 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-white/15 transition">
                  <div className="flex items-start gap-3">
                    <div className="p-2.5 rounded-xl bg-indigo-500/25 text-indigo-300">
                      <ShieldCheck className="w-5 h-5" />
                    </div>
                    <div>
                      <span className="font-semibold text-sm">Admin Control Center</span>
                      <p className="text-xs text-slate-300 mt-0.5">
                        Dr. Kavitha Rao • HITL AI Queue, Bilingual Approvals &amp; Master Timetable
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => handleDemo("ADMIN")}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-white text-xs font-bold transition shadow-lg shadow-indigo-500/25"
                  >
                    Enter Admin
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Passwordless Parent Flow Notice */}
          <div className="mt-6 pt-5 border-t border-white/15 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <Bot className="w-4 h-4 text-indigo-300 mt-0.5 shrink-0" />
              <p className="text-xs text-slate-300">
                <span className="font-semibold text-white">Parents do not need logins.</span> Bilingual WhatsApp/Email
                alerts include a passwordless Magic Link (<code className="text-indigo-200">/parent-ack?token=...</code>).
              </p>
            </div>
            <Link
              href="/parent-ack?token=demo-ack-token-aarav"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-300 hover:text-white shrink-0"
            >
              Preview Parent Magic Link
              <ExternalLink className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        {/* Right Standard RBAC Credentials Form */}
        <div className="lg:col-span-5 bg-white rounded-3xl p-6 md:p-10 shadow-2xl flex flex-col justify-center">
          <div className="flex items-center gap-2.5 mb-2">
            <div className="h-9 w-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center">
              <Lock className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-slate-900">Institutional Sign In</h2>
              <p className="text-xs text-slate-500">
                Students: Sign in with USN • Faculty &amp; Admin: Institutional Email
              </p>
            </div>
          </div>

          {error && (
            <div className="mt-4 rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-xs text-rose-700 font-medium">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Student USN or Institutional Email
              </label>
              <input
                type="text"
                required
                value={identifier}
                onChange={(e) => setIdentifier(e.target.value)}
                placeholder="4AL23CS001 or name@alvas.edu.in"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Password</label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold py-2.5 text-sm transition flex items-center justify-center gap-2 disabled:opacity-60"
            >
              <UserCheck className="w-4 h-4" />
              {submitting ? "Signing in..." : "Sign In to Workspace"}
            </button>
          </form>

          <div className="mt-6 rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-3 text-xs text-slate-600">
            <div className="flex items-center justify-between">
              <p className="font-semibold text-slate-800">Quick-Fill Student USN</p>
              <span className="text-[11px] text-slate-500">
                Pass: <code className="bg-white px-1.5 py-0.5 rounded border">demo1234</code>
              </span>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {STUDENT_USN_CHIPS.map((chip) => {
                const isSelected = identifier.trim().toUpperCase() === chip.usn;
                return (
                  <button
                    key={chip.usn}
                    type="button"
                    onClick={() => {
                      setIdentifier(chip.usn);
                      setPassword("demo1234");
                    }}
                    title={`${chip.name} (${chip.tag} risk)`}
                    className={`px-2.5 py-1.5 rounded-lg font-mono text-[11px] font-bold border transition ${
                      isSelected
                        ? "bg-indigo-600 text-white border-indigo-600 shadow-sm"
                        : "bg-white text-slate-700 border-slate-200 hover:border-indigo-300 hover:text-indigo-700"
                    }`}
                  >
                    {chip.usn}
                  </button>
                );
              })}
            </div>

            <div className="pt-2 border-t border-slate-200 grid grid-cols-1 gap-1">
              <button
                type="button"
                onClick={() => {
                  setIdentifier("vikramaditya.nair@alvas.edu.in");
                  setPassword("demo1234");
                }}
                className="text-left hover:text-indigo-600 truncate"
              >
                • Faculty: <span className="font-mono">vikramaditya.nair@alvas.edu.in</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setIdentifier("admin@alvas.edu.in");
                  setPassword("demo1234");
                }}
                className="text-left hover:text-indigo-600 truncate"
              >
                • Admin: <span className="font-mono">admin@alvas.edu.in</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
