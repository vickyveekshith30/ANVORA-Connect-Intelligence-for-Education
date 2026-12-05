"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  ExternalLink,
  GraduationCap,
  Lock,
  ShieldCheck,
  UserCheck,
  Users,
} from "lucide-react";
import { ThemeToggle } from "@/components/ThemeToggle";
import { ProSignInAnimation } from "@/components/ui/pro-sign-in-animation";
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

const FACULTY_PRESETS = [
  { email: "vikramaditya.nair@alvas.edu.in", label: "Dr. Vikramaditya Nair" },
  { email: "rajeshwari.hegde@alvas.edu.in", label: "Prof. Rajeshwari Hegde" },
  { email: "sneha.deshmukh@alvas.edu.in", label: "Prof. Sneha Deshmukh" },
] as const;

export function LoginView() {
  const { loginWithIdentifier } = useAuth();
  const router = useRouter();

  const [roleMode, setRoleMode] = useState<UserRole>("STUDENT");
  const [identifier, setIdentifier] = useState("4AL23CS001");
  const [password, setPassword] = useState("demo1234");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [hoveringSignIn, setHoveringSignIn] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const usnParam = params.get("usn");
    if (usnParam && usnParam.trim()) {
      setRoleMode("STUDENT");
      setIdentifier(usnParam.trim().toUpperCase());
      setPassword("demo1234");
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

  const handleQuickFill = (role: UserRole) => {
    setError(null);
    setRoleMode(role);
    setPassword("demo1234");
    if (role === "STUDENT") {
      setIdentifier((prev) => (prev.includes("@") || !prev.trim() ? "4AL23CS001" : prev.trim().toUpperCase()));
    } else if (role === "FACULTY") {
      setIdentifier("vikramaditya.nair@alvas.edu.in");
    } else {
      setIdentifier("admin@alvas.edu.in");
    }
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

  return (
    <ProSignInAnimation variant="login" hovering={hoveringSignIn} className="flex items-center justify-center p-4 md:p-8">
      <div className="mx-auto w-full max-w-6xl min-h-[calc(100vh-4rem)] flex items-center">
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* LEFT PANEL: ONLY Project Title and Concise Description */}
          <div className="lg:col-span-6 rise orbital-glass rounded-3xl p-8 md:p-12 flex flex-col justify-center relative overflow-hidden">
            <div className="pointer-events-none absolute -top-24 -left-24 h-64 w-64 rounded-full bg-[#02EEFF]/18 dark:bg-[#A3A3A3]/10 blur-3xl" />
            <div className="pointer-events-none absolute -bottom-24 -right-20 h-72 w-72 rounded-full bg-[#4B64BF]/25 dark:bg-[#A3A3A3]/10 blur-3xl" />
            <div className="relative z-10 space-y-4">
              <h1 className="text-3xl md:text-4xl font-extrabold font-playfair tracking-tight leading-tight bg-gradient-to-r from-[#0891B2] via-[#3B52A8] to-[#0B1024] dark:from-white dark:via-[#E5E5E5] dark:to-[#A3A3A3] bg-clip-text text-transparent">
                ANVORA - Connect Intelligent for Education
              </h1>
              <p className="text-sm md:text-base text-slate-700 dark:text-[#A3A3A3] leading-relaxed">
                Smart School/College Management and Intervention Assistant powered by autonomous LangGraph agents for
                early intervention, smart faculty substitution, and HITL parent outreach.
              </p>
            </div>
          </div>

          {/* RIGHT PANEL: Role Quick-Fill Buttons + Student USN & Sign-In Form */}
          <div className="lg:col-span-6 rise orbital-glass rounded-3xl p-6 md:p-10 flex flex-col justify-between">
            <div>
              <div className="flex items-start justify-between gap-3 mb-5">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-2xl bg-gradient-to-br from-[#02EEFF]/25 to-[#4B64BF]/35 dark:from-white/10 dark:to-[#A3A3A3]/10 border border-[#4B64BF]/35 dark:border-[#A3A3A3]/30 text-[#0891B2] dark:text-[#A3A3A3] flex items-center justify-center shrink-0">
                    <Lock className="w-4 h-4" />
                  </div>
                  <div>
                    <h2 className="text-xl font-bold font-playfair text-slate-900 dark:text-white">
                      Institutional Sign In
                    </h2>
                    <p className="text-xs text-slate-600 dark:text-[#A3A3A3]">
                      Autofill a demo portal role or sign in with Student USN
                    </p>
                  </div>
                </div>
                <ThemeToggle />
              </div>

              {/* Quick-Fill Role Buttons */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 mb-5">
                <button
                  type="button"
                  onClick={() => handleQuickFill("STUDENT")}
                  className={`cursor-pointer rounded-2xl border px-3.5 py-3 text-left transition flex items-center gap-2 ${
                    roleMode === "STUDENT"
                      ? "bg-[#02EEFF]/15 border-[#0891B2] dark:bg-[#A3A3A3]/15 dark:border-[#A3A3A3] text-slate-900 dark:text-white shadow-[0_0_20px_-8px_rgba(2,238,255,0.55)] dark:shadow-[0_0_20px_-10px_rgba(163,163,163,0.4)]"
                      : "orbital-inset text-slate-700 dark:text-[#A3A3A3] hover:border-[#4B64BF]/50 dark:hover:border-[#A3A3A3]/60 dark:hover:text-white"
                  }`}
                >
                  <GraduationCap className="w-4 h-4 text-[#0891B2] dark:text-white shrink-0" />
                  <span className="text-xs font-bold">Student Portal</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleQuickFill("FACULTY")}
                  className={`cursor-pointer rounded-2xl border px-3.5 py-3 text-left transition flex items-center gap-2 ${
                    roleMode === "FACULTY"
                      ? "bg-[#7FA0FF]/25 border-[#4B64BF] dark:bg-[#A3A3A3]/15 dark:border-[#A3A3A3] text-slate-900 dark:text-white shadow-[0_0_20px_-8px_rgba(127,160,255,0.55)] dark:shadow-[0_0_20px_-10px_rgba(163,163,163,0.4)]"
                      : "orbital-inset text-slate-700 dark:text-[#A3A3A3] hover:border-[#4B64BF]/50 dark:hover:border-[#A3A3A3]/60 dark:hover:text-white"
                  }`}
                >
                  <Users className="w-4 h-4 text-[#4B64BF] dark:text-[#A3A3A3] shrink-0" />
                  <span className="text-xs font-bold">Teacher Portal</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleQuickFill("ADMIN")}
                  className={`cursor-pointer rounded-2xl border px-3.5 py-3 text-left transition flex items-center gap-2 ${
                    roleMode === "ADMIN"
                      ? "bg-[#4B64BF]/30 border-[#4B64BF] dark:bg-[#A3A3A3]/15 dark:border-[#A3A3A3] text-slate-900 dark:text-white shadow-[0_0_20px_-8px_rgba(75,100,191,0.65)] dark:shadow-[0_0_20px_-10px_rgba(163,163,163,0.4)]"
                      : "orbital-inset text-slate-700 dark:text-[#A3A3A3] hover:border-[#4B64BF]/50 dark:hover:border-[#A3A3A3]/60 dark:hover:text-white"
                  }`}
                >
                  <ShieldCheck className="w-4 h-4 text-[#0891B2] dark:text-[#A3A3A3] shrink-0" />
                  <span className="text-xs font-bold">Admin Control Center</span>
                </button>
              </div>

              {error && (
                <div className="mb-4 rounded-xl bg-rose-500/15 border border-rose-500/45 px-4 py-3 text-xs text-rose-800 dark:text-rose-200 font-medium">
                  {error}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label
                    htmlFor="portal-identifier"
                    className="block text-xs font-semibold text-slate-700 dark:text-[#A3A3A3] mb-1.5"
                  >
                    {roleMode === "STUDENT" ? "Student USN" : "Institutional Email"}
                  </label>
                  <input
                    id="portal-identifier"
                    type="text"
                    required
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder={roleMode === "STUDENT" ? "4AL23CS001" : "name@alvas.edu.in"}
                    className="orbital-input w-full rounded-xl px-3.5 py-2.5 text-sm font-medium focus:outline-none focus:border-[#0891B2] dark:focus:border-[#A3A3A3] focus:ring-2 focus:ring-[#02EEFF]/25 dark:focus:ring-[#A3A3A3]/25"
                  />
                </div>

                {/* Quick-Select Student USN Chips */}
                {roleMode === "STUDENT" && (
                  <div className="orbital-inset rounded-2xl p-3 space-y-2">
                    <div className="flex items-center justify-between text-[11px] text-slate-600 dark:text-[#A3A3A3]">
                      <span className="font-semibold text-slate-800 dark:text-white">Quick-Select Student USN</span>
                      <span>
                        Pass:{" "}
                        <code className="text-[#0891B2] dark:text-white font-semibold">demo1234</code>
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
                              setRoleMode("STUDENT");
                              setIdentifier(chip.usn);
                              setPassword("demo1234");
                            }}
                            title={`${chip.name} (${chip.tag} risk)`}
                            className={`cursor-pointer px-2.5 py-1 rounded-lg text-[11px] font-bold border transition ${
                              isSelected
                                ? "bg-[#02EEFF] text-[#040712] border-[#02EEFF] dark:bg-[#A3A3A3] dark:text-[#0A0A0A] dark:border-[#A3A3A3] shadow-sm"
                                : "bg-white/80 dark:bg-[#0A0A0A] text-slate-800 dark:text-[#A3A3A3] border-[#4B64BF]/25 dark:border-[#A3A3A3]/25 hover:border-[#0891B2] dark:hover:border-[#A3A3A3] dark:hover:text-white"
                            }`}
                          >
                            {chip.usn}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {roleMode === "FACULTY" && (
                  <div className="flex flex-wrap gap-1.5">
                    {FACULTY_PRESETS.map((fac) => (
                      <button
                        key={fac.email}
                        type="button"
                        onClick={() => {
                          setIdentifier(fac.email);
                          setPassword("demo1234");
                        }}
                        className={`cursor-pointer px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition ${
                          identifier.trim().toLowerCase() === fac.email
                            ? "bg-[#7FA0FF]/30 text-slate-900 border-[#4B64BF] dark:bg-[#A3A3A3] dark:text-[#0A0A0A] dark:border-[#A3A3A3]"
                            : "bg-white/80 dark:bg-[#0A0A0A] text-slate-700 dark:text-[#A3A3A3] border-[#4B64BF]/25 dark:border-[#A3A3A3]/25 dark:hover:text-white"
                        }`}
                      >
                        {fac.label}
                      </button>
                    ))}
                  </div>
                )}

                <div>
                  <label
                    htmlFor="portal-password"
                    className="block text-xs font-semibold text-slate-700 dark:text-[#A3A3A3] mb-1.5"
                  >
                    Password
                  </label>
                  <input
                    id="portal-password"
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="orbital-input w-full rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#0891B2] dark:focus:border-[#A3A3A3] focus:ring-2 focus:ring-[#02EEFF]/25 dark:focus:ring-[#A3A3A3]/25"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  onPointerEnter={() => setHoveringSignIn(true)}
                  onPointerLeave={() => setHoveringSignIn(false)}
                  className="cursor-pointer w-full rounded-xl bg-gradient-to-r from-[#02EEFF] via-[#7FA0FF] to-[#4B64BF] dark:from-white dark:via-[#D4D4D4] dark:to-[#A3A3A3] hover:brightness-110 text-[#040712] dark:text-[#0A0A0A] font-extrabold py-2.5 text-sm transition flex items-center justify-center gap-2 shadow-[0_12px_30px_-10px_rgba(2,238,255,0.6)] dark:shadow-[0_12px_30px_-10px_rgba(163,163,163,0.3)] disabled:opacity-60"
                >
                  <UserCheck className="w-4 h-4" />
                  <span>{submitting ? "Signing in..." : "Sign In to Workspace"}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>
            </div>

            <div className="mt-6 pt-4 border-t border-[#4B64BF]/20 dark:border-[#A3A3A3]/20 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-[#A3A3A3]">
              <span>Passwordless Parent Connect</span>
              <Link
                href="/parent-ack?token=demo-ack-token-aarav"
                className="inline-flex items-center gap-1.5 font-semibold text-[#0891B2] dark:text-white hover:opacity-80 transition"
              >
                Preview Parent Magic Link
                <ExternalLink className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </ProSignInAnimation>
  );
}
