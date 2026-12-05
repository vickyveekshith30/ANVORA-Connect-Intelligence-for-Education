"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Activity,
  BookOpen,
  Bot,
  CalendarPlus,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileCheck2,
  GraduationCap,
  LogOut,
  MessageSquare,
  Plus,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Users,
  XCircle,
} from "lucide-react";
import { RoleGuard } from "@/components/RoleGuard";
import { ThemeToggle } from "@/components/ThemeToggle";
import { ProSignInAnimation } from "@/components/ui/pro-sign-in-animation";
import { apiRequest } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import type { AgentApprovalItem, LanguageCode, SmsDispatchLogItem } from "@/lib/types";

type AdminSection = "hitl" | "students" | "faculty" | "courses" | "timetable" | "events" | "ledger";
type HitlFilter = "ALL_PENDING" | "INTERVENTION" | "MONTHLY_DIGEST" | "SMART_SUBSTITUTION" | "HISTORY";

interface AdminOverview {
  total_students: number;
  at_risk_students: number;
  total_faculty: number;
  faculty_on_leave: number;
  pending_approvals: number;
  active_substitutions: number;
  parent_sent: number;
  parent_acknowledged: number;
}

function AdminPortalContent() {
  const { user, logout } = useAuth();
  const router = useRouter();

  const [section, setSection] = useState<AdminSection>("hitl");
  const [hitlFilter, setHitlFilter] = useState<HitlFilter>("ALL_PENDING");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [approvals, setApprovals] = useState<AgentApprovalItem[]>([]);
  const [students, setStudents] = useState<Array<Record<string, unknown>>>([]);
  const [facultyList, setFacultyList] = useState<Array<Record<string, unknown>>>([]);
  const [courses, setCourses] = useState<Array<Record<string, unknown>>>([]);
  const [timetable, setTimetable] = useState<Array<Record<string, unknown>>>([]);
  const [events, setEvents] = useState<Array<Record<string, unknown>>>([]);
  const [parentComms, setParentComms] = useState<Array<Record<string, unknown>>>([]);
  const [auditLogs, setAuditLogs] = useState<Array<Record<string, unknown>>>([]);
  const [smsLogs, setSmsLogs] = useState<SmsDispatchLogItem[]>([]);
  const [dispatchingSms, setDispatchingSms] = useState(false);

  const [draftEdits, setDraftEdits] = useState<Record<string, { en: string; local: string }>>({});
  const [generatedLinks, setGeneratedLinks] = useState<Record<string, string>>({});

  const [newStudent, setNewStudent] = useState({
    full_name: "",
    email: "",
    usn: "",
    dob: "2005-06-15",
    department: "Computer Science & Engineering",
    semester: 5,
    section: "A",
    preferred_language: "kn" as LanguageCode,
    parent_name: "",
    parent_phone: "",
    parent_email: "",
  });

  const [newEvent, setNewEvent] = useState({
    title: "",
    description: "",
    event_type: "COLLEGE_EVENT",
    location: "Main Auditorium",
    start_time: new Date(Date.now() + 48 * 3600 * 1000).toISOString().slice(0, 16),
    end_time: new Date(Date.now() + 50 * 3600 * 1000).toISOString().slice(0, 16),
  });

  const [newCourse, setNewCourse] = useState({
    code: "",
    title: "",
    department: "Computer Science & Engineering",
    semester: 5,
    section: "A",
    faculty_id: "",
    credits: 4,
  });

  const [newTimetableSlot, setNewTimetableSlot] = useState({
    course_id: "",
    faculty_id: "",
    day_of_week: "FRIDAY",
    period_number: 4,
    start_time: "14:00",
    end_time: "14:55",
    room: "LH-303",
    semester: 5,
    section: "A",
  });

  const loadAll = useCallback(async () => {
    setLoadError(null);
    try {
      const [ov, ap, st, fac, crs, tt, ev, pc, al, sms] = await Promise.all([
        apiRequest<AdminOverview>("/api/v1/admin/overview"),
        apiRequest<{ approvals: AgentApprovalItem[] }>("/api/v1/approvals"),
        apiRequest<{ students: Array<Record<string, unknown>> }>("/api/v1/admin/students"),
        apiRequest<{ faculty: Array<Record<string, unknown>> }>("/api/v1/admin/faculty"),
        apiRequest<{ courses: Array<Record<string, unknown>> }>("/api/v1/admin/courses"),
        apiRequest<{ slots: Array<Record<string, unknown>> }>("/api/v1/admin/timetable"),
        apiRequest<{ events: Array<Record<string, unknown>> }>("/api/v1/admin/events"),
        apiRequest<{ communications: Array<Record<string, unknown>> }>("/api/v1/admin/parent-communications"),
        apiRequest<{ audit_logs: Array<Record<string, unknown>> }>("/api/v1/admin/audit-logs"),
        apiRequest<{ logs: SmsDispatchLogItem[] }>("/api/admin/monthly-reports/logs").catch(() => ({ logs: [] })),
      ]);
      setOverview(ov);
      setApprovals(ap.approvals);
      setStudents(st.students);
      setFacultyList(fac.faculty);
      setCourses(crs.courses);
      setTimetable(tt.slots);
      setEvents(ev.events);
      setParentComms(pc.communications);
      setAuditLogs(al.audit_logs);
      setSmsLogs(Array.isArray(sms?.logs) ? sms.logs : []);

      setDraftEdits((prev) => {
        const next = { ...prev };
        for (const a of ap.approvals) {
          if (!next[a.id]) {
            next[a.id] = { en: a.draft_message_en, local: a.draft_message_local };
          }
        }
        return next;
      });
      if (fac.faculty.length > 0) {
        setNewCourse((prev) => (prev.faculty_id ? prev : { ...prev, faculty_id: String(fac.faculty[0].id) }));
      }
      if (crs.courses.length > 0) {
        setNewTimetableSlot((prev) =>
          prev.course_id
            ? prev
            : {
                ...prev,
                course_id: String(crs.courses[0].id),
                faculty_id: String(crs.courses[0].faculty_id),
              }
        );
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to load Admin Control Center data";
      setLoadError(msg);
      setToast(msg);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const filteredApprovals = useMemo(() => {
    return approvals.filter((item) => {
      if (hitlFilter === "HISTORY") return item.status !== "PENDING_APPROVAL";
      if (item.status !== "PENDING_APPROVAL") return false;
      if (hitlFilter === "ALL_PENDING") return true;
      if (hitlFilter === "INTERVENTION") {
        return item.category === "INTERVENTION_ALERT" || item.category === "DEADLINE_ALERT";
      }
      return item.category === hitlFilter;
    });
  }, [approvals, hitlFilter]);

  const handleApprove = async (item: AgentApprovalItem) => {
    try {
      const edits = draftEdits[item.id];
      const res = await apiRequest<{
        executed_actions?: { magic_link?: string; applied_substitutions?: unknown[] };
      }>(`/api/v1/approvals/${item.id}/approve`, {
        method: "POST",
        body: JSON.stringify({
          draft_message_en: edits?.en ?? item.draft_message_en,
          draft_message_local: edits?.local ?? item.draft_message_local,
          review_note: "Approved & Dispatched via Admin Control Center",
        }),
      });
      const magicLink = res.executed_actions?.magic_link;
      if (magicLink) {
        setGeneratedLinks((prev) => ({ ...prev, [item.id]: magicLink }));
        setToast(`Approved & Sent! Parent Magic Link ready: ${magicLink}`);
      } else if (res.executed_actions?.applied_substitutions) {
        setToast(
          `Approved Smart Substitution! Updated ${res.executed_actions.applied_substitutions.length} timetable period(s) and notified students.`
        );
      } else {
        setToast("Approved & executed successfully.");
      }
      await loadAll();
    } catch (err) {
      setToast(err instanceof Error ? err.message : "Failed to approve action");
    }
  };

  const handleReject = async (item: AgentApprovalItem) => {
    try {
      await apiRequest(`/api/v1/approvals/${item.id}/reject`, {
        method: "POST",
        body: JSON.stringify({ review_note: "Rejected by Admin" }),
      });
      setToast(`Rejected card: ${item.title}`);
      await loadAll();
    } catch (err) {
      setToast(err instanceof Error ? err.message : "Failed to reject action");
    }
  };

  const handleRunAgent = async (kind: "digest" | "deadline" | "substitution" | "reset") => {
    try {
      if (kind === "digest") {
        const res = await apiRequest<{ staged_digests: number }>("/api/v1/cron/monthly-digest", { method: "POST" });
        setToast(`Monthly Digest Agent staged ${res.staged_digests} bilingual digest card(s) in HITL Queue.`);
        setHitlFilter("MONTHLY_DIGEST");
      } else if (kind === "deadline") {
        const res = await apiRequest<{
          scanned_urgent_count: number;
          flagged_below_50pct_count: number;
          student_nudges_sent: number;
        }>("/api/v1/cron/deadline-sweep", { method: "POST" });
        setToast(
          `48h Deadline Sweep scanned ${res.scanned_urgent_count} urgent task(s), flagged ${res.flagged_below_50pct_count} (<50%), and dispatched ${res.student_nudges_sent} student nudge(s).`
        );
      } else if (kind === "substitution") {
        const res = await apiRequest<{ checked_faculty_count: number }>(
          "/api/v1/admin/timetable/conflict-check?day_of_week=FRIDAY",
          {
            method: "POST",
          }
        );
        setToast(
          res.checked_faculty_count > 0
            ? `Checked ${res.checked_faculty_count} faculty on leave and staged conflict-free substitutions.`
            : "No faculty currently marked on leave. Toggle a faculty member on leave to test Smart Substitution."
        );
        setHitlFilter("SMART_SUBSTITUTION");
      } else {
        await apiRequest("/api/v1/admin/reset-demo", { method: "POST" });
        setGeneratedLinks({});
        setToast("Demo database reset cleanly to initial seed data.");
      }
      setSection("hitl");
      await loadAll();
    } catch (err) {
      setToast(err instanceof Error ? err.message : "Agent action failed");
    }
  };

  const handleAdminToggleLeave = async (facId: string, currentLeave: boolean) => {
    try {
      await apiRequest(`/api/v1/admin/faculty/${facId}/leave`, {
        method: "POST",
        body: JSON.stringify({ is_on_leave: !currentLeave, day_of_week: "FRIDAY" }),
      });
      setToast(
        !currentLeave
          ? "Faculty marked on leave — Smart Substitution Agent staged a plan in HITL Queue!"
          : "Faculty leave cleared."
      );
      await loadAll();
    } catch (err) {
      setToast(err instanceof Error ? err.message : "Failed to update faculty leave status");
    }
  };

  const handleCreateStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest("/api/v1/admin/students", { method: "POST", body: JSON.stringify(newStudent) });
      setToast(`Enrolled student ${newStudent.full_name} (${newStudent.usn}).`);
      setNewStudent({
        ...newStudent,
        full_name: "",
        email: "",
        usn: "",
        parent_name: "",
        parent_phone: "",
        parent_email: "",
      });
      await loadAll();
    } catch (err) {
      setToast(err instanceof Error ? err.message : "Failed to enroll student");
    }
  };

  const handleCreateCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest("/api/v1/admin/courses", { method: "POST", body: JSON.stringify(newCourse) });
      setToast(`Created course ${newCourse.code}: ${newCourse.title}.`);
      setNewCourse({ ...newCourse, code: "", title: "" });
      await loadAll();
    } catch (err) {
      setToast(err instanceof Error ? err.message : "Failed to create course");
    }
  };

  const handleCreateTimetableSlot = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest("/api/v1/admin/timetable", { method: "POST", body: JSON.stringify(newTimetableSlot) });
      setToast(`Saved ${newTimetableSlot.day_of_week} Period ${newTimetableSlot.period_number} slot.`);
      await loadAll();
    } catch (err) {
      setToast(err instanceof Error ? err.message : "Failed to save timetable slot");
    }
  };

  const handleCreateEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest("/api/v1/admin/events", {
        method: "POST",
        body: JSON.stringify({
          ...newEvent,
          start_time: new Date(newEvent.start_time).toISOString(),
          end_time: new Date(newEvent.end_time).toISOString(),
        }),
      });
      setToast(`Published event '${newEvent.title}' to Student Calendars.`);
      setNewEvent({ ...newEvent, title: "", description: "" });
      await loadAll();
    } catch (err) {
      setToast(err instanceof Error ? err.message : "Failed to publish event");
    }
  };

  const handleDispatchMonthlySms = async () => {
    setDispatchingSms(true);
    try {
      const res = await apiRequest<{ month: string; total_students: number }>(
        "/api/admin/monthly-reports/dispatch",
        { method: "POST" }
      );
      setToast(`Dispatched ${res.total_students} monthly parent SMS report(s) for ${res.month}.`);
      setSection("ledger");
      await loadAll();
    } catch (err) {
      setToast(err instanceof Error ? err.message : "Failed to dispatch monthly SMS reports");
    } finally {
      setDispatchingSms(false);
    }
  };

  if (loading) {
    return (
      <ProSignInAnimation variant="portal" className="flex items-center justify-center">
        <div className="orbital-glass rounded-3xl p-8 flex flex-col items-center gap-3">
          <div className="h-9 w-9 rounded-full border-2 border-[#0891B2] dark:border-[#A3A3A3] border-t-transparent animate-spin" />
          <p className="text-sm font-medium text-slate-700 dark:text-[#A3A3A3]">Loading Admin Control Center...</p>
        </div>
      </ProSignInAnimation>
    );
  }

  if (!overview) {
    return (
      <ProSignInAnimation variant="portal" className="flex items-center justify-center p-4">
        <div className="orbital-glass rounded-3xl p-8 max-w-md w-full text-center space-y-4">
          <ShieldCheck className="w-10 h-10 text-rose-600 dark:text-rose-300 mx-auto" />
          <h2 className="text-lg font-bold font-playfair text-slate-900 dark:text-white">
            Unable to Load Admin Control Center
          </h2>
          <p className="text-xs text-slate-600 dark:text-[#A3A3A3]">
            {loadError || "Check that the FastAPI backend server is running on port 8000."}
          </p>
          <div className="flex items-center justify-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => {
                setLoading(true);
                void loadAll();
              }}
              className="cursor-pointer inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-[#02EEFF] to-[#7FA0FF] dark:from-white dark:to-[#A3A3A3] text-[#070B19] dark:text-[#0A0A0A] text-xs font-extrabold"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Retry
            </button>
            <button
              type="button"
              onClick={() => {
                logout();
                router.push("/login");
              }}
              className="cursor-pointer px-4 py-2 rounded-xl orbital-inset text-xs font-semibold text-slate-700 dark:text-[#A3A3A3]"
            >
              Sign Out
            </button>
          </div>
        </div>
      </ProSignInAnimation>
    );
  }

  return (
    <ProSignInAnimation variant="portal">
      <header className="sticky top-0 z-20 orbital-header px-5 md:px-8 py-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-gradient-to-br from-[#02EEFF]/25 to-[#4B64BF]/35 dark:from-white/10 dark:to-[#A3A3A3]/10 border border-[#4B64BF]/35 dark:border-[#A3A3A3]/30 text-[#0891B2] dark:text-white flex items-center justify-center">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-base font-bold font-playfair text-slate-900 dark:text-white">
              ANVORA — Admin Control Center
            </h1>
            <p className="text-xs text-slate-600 dark:text-[#A3A3A3]">
              {user?.full_name} • Institutional Governance &amp; HITL Agent Orchestration
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <ThemeToggle />

          <button
            type="button"
            onClick={() => void handleRunAgent("digest")}
            className="cursor-pointer px-3 py-2 rounded-xl bg-[#4B64BF]/20 hover:bg-[#4B64BF]/35 dark:bg-[#A3A3A3]/15 dark:hover:bg-[#A3A3A3]/25 border border-[#4B64BF]/40 dark:border-[#A3A3A3]/30 text-[#3B52A8] dark:text-white text-xs font-bold transition"
          >
            Run Monthly Digest Agent
          </button>
          <button
            type="button"
            onClick={() => void handleRunAgent("deadline")}
            className="cursor-pointer px-3 py-2 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/35 border border-emerald-500/40 text-emerald-800 dark:text-emerald-200 text-xs font-bold transition"
          >
            Run 48h Deadline Sweep
          </button>
          <button
            type="button"
            onClick={() => void handleRunAgent("substitution")}
            className="cursor-pointer px-3 py-2 rounded-xl bg-amber-500/20 hover:bg-amber-500/35 border border-amber-500/45 text-amber-900 dark:text-amber-200 text-xs font-bold transition"
          >
            Check Timetable Conflicts
          </button>
          <button
            type="button"
            disabled={dispatchingSms}
            onClick={() => void handleDispatchMonthlySms()}
            className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#02EEFF]/15 hover:bg-[#02EEFF]/25 dark:bg-[#A3A3A3]/15 dark:hover:bg-[#A3A3A3]/25 border border-[#0891B2]/45 dark:border-[#A3A3A3]/35 text-[#0E7490] dark:text-white text-xs font-bold transition disabled:opacity-60"
          >
            <MessageSquare className="w-3.5 h-3.5" />
            {dispatchingSms ? "Sending SMS..." : "Send Monthly SMS"}
          </button>
          <button
            type="button"
            onClick={() => void handleRunAgent("reset")}
            className="cursor-pointer inline-flex items-center gap-1 px-3 py-2 rounded-xl orbital-inset text-slate-700 dark:text-[#E5E5E5] text-xs font-semibold"
            title="Restore initial demo seed data"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Demo
          </button>
          <button
            type="button"
            onClick={() => {
              logout();
              router.push("/login");
            }}
            className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/30 border border-rose-500/35 text-rose-700 dark:text-rose-200 text-xs font-semibold transition"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </div>
      </header>

      <main className="max-w-7xl mx-auto p-5 md:p-8 space-y-6">
        {toast && (
          <div className="rounded-2xl bg-[#02EEFF]/15 dark:bg-[#171717] border border-[#0891B2]/45 dark:border-[#A3A3A3]/40 text-slate-900 dark:text-white px-5 py-3 text-xs md:text-sm font-medium flex items-center justify-between gap-4 shadow-md">
            <span className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#0891B2] dark:text-white shrink-0" />
              {toast}
            </span>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="cursor-pointer text-[#0891B2] dark:text-[#A3A3A3] hover:text-white text-xs"
            >
              Dismiss
            </button>
          </div>
        )}

        <section className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-6 gap-3.5">
          {[
            { label: "Pending HITL", val: overview.pending_approvals, tone: "text-amber-700 dark:text-amber-300" },
            {
              label: "At-Risk Students",
              val: `${overview.at_risk_students}/${overview.total_students}`,
              tone: "text-rose-700 dark:text-rose-300",
            },
            {
              label: "Faculty On Leave",
              val: `${overview.faculty_on_leave}/${overview.total_faculty}`,
              tone: "text-[#3B52A8] dark:text-[#A3A3A3]",
            },
            { label: "Active Substitutions", val: overview.active_substitutions, tone: "text-emerald-700 dark:text-emerald-300" },
            { label: "Parent Alerts Sent", val: overview.parent_sent, tone: "text-[#0891B2] dark:text-white" },
            { label: "Parent Acknowledged", val: overview.parent_acknowledged, tone: "text-emerald-800 dark:text-emerald-200" },
          ].map((k) => (
            <div key={k.label} className="orbital-glass rounded-2xl p-4">
              <p className="text-[11px] font-semibold text-slate-600 dark:text-[#A3A3A3]">{k.label}</p>
              <p className={`text-2xl font-extrabold mt-1 ${k.tone}`}>{k.val}</p>
            </div>
          ))}
        </section>

        <nav className="flex flex-wrap items-center gap-2 orbital-glass p-2 rounded-2xl">
          {[
            { id: "hitl" as AdminSection, label: `HITL Approval Queue (${overview.pending_approvals})`, icon: Bot },
            { id: "students" as AdminSection, label: "Students", icon: GraduationCap },
            { id: "faculty" as AdminSection, label: "Faculty", icon: Users },
            { id: "courses" as AdminSection, label: "Courses", icon: BookOpen },
            { id: "timetable" as AdminSection, label: "Master Timetable", icon: Clock },
            { id: "events" as AdminSection, label: "College Events", icon: CalendarPlus },
            { id: "ledger" as AdminSection, label: "Parent & Audit Ledger", icon: FileCheck2 },
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSection(tab.id)}
                className={`cursor-pointer inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold border transition ${
                  section === tab.id
                    ? "bg-[#02EEFF]/20 text-[#0E7490] dark:bg-[#A3A3A3] dark:text-[#0A0A0A] border-[#0891B2] dark:border-[#A3A3A3]"
                    : "text-slate-700 dark:text-[#A3A3A3] border-transparent hover:bg-white/60 dark:hover:bg-white/10 dark:hover:text-white"
                }`}
              >
                <Icon className="w-4 h-4" />
                {tab.label}
              </button>
            );
          })}
        </nav>

        {section === "hitl" && (
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-2">
                {[
                  { id: "ALL_PENDING" as HitlFilter, label: "All Pending" },
                  { id: "INTERVENTION" as HitlFilter, label: "Intervention & Parent Alerts" },
                  { id: "MONTHLY_DIGEST" as HitlFilter, label: "Monthly Parent Digests" },
                  { id: "SMART_SUBSTITUTION" as HitlFilter, label: "Smart Substitutions" },
                  { id: "HISTORY" as HitlFilter, label: "Processed History" },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setHitlFilter(f.id)}
                    className={`cursor-pointer px-3.5 py-1.5 rounded-full text-xs font-bold border transition ${
                      hitlFilter === f.id
                        ? "bg-[#02EEFF] text-[#070B19] border-[#02EEFF] dark:bg-[#A3A3A3] dark:text-[#0A0A0A] dark:border-[#A3A3A3]"
                        : "orbital-inset text-slate-700 dark:text-[#A3A3A3]"
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => void loadAll()}
                className="cursor-pointer inline-flex items-center gap-1.5 text-xs font-semibold text-[#0891B2] dark:text-white"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Refresh Queue
              </button>
            </div>

            {filteredApprovals.length === 0 ? (
              <div className="orbital-glass rounded-3xl p-10 text-center space-y-2">
                <CheckCircle2 className="w-10 h-10 text-emerald-600 dark:text-emerald-300 mx-auto" />
                <p className="text-sm font-bold text-slate-900 dark:text-white">Queue Clear for This Filter</p>
                <p className="text-xs text-slate-600 dark:text-[#A3A3A3]">
                  Use the top buttons (Monthly Digest, 48h Sweep, Faculty Leave) to stage new autonomous agent actions.
                </p>
              </div>
            ) : (
              <div className="space-y-4">
                {filteredApprovals.map((item) => {
                  const magicLink =
                    generatedLinks[item.id] ||
                    (item.ack_token && item.comm_status !== "STAGED" ? `/parent-ack?token=${item.ack_token}` : null);
                  const confPct = Math.round(item.confidence_score * 100);
                  const substitutions = Array.isArray(item.payload?.substitutions)
                    ? (item.payload.substitutions as Array<Record<string, unknown>>)
                    : [];

                  return (
                    <div key={item.id} className="orbital-glass rounded-3xl p-6 space-y-4">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-[11px] font-extrabold uppercase px-2.5 py-0.5 rounded-full bg-[#4B64BF]/20 text-[#3B52A8] dark:bg-[#A3A3A3]/15 dark:text-[#A3A3A3] border border-[#4B64BF]/35">
                              {item.agent_type.replace("_", " ")}
                            </span>
                            <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-slate-200/70 dark:bg-white/10 text-slate-800 dark:text-[#E5E5E5]">
                              {item.category.replace("_", " ")}
                            </span>
                            <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-800 dark:text-emerald-200 border border-emerald-500/35">
                              {confPct}% AI Confidence
                            </span>
                          </div>
                          <h3 className="text-lg font-bold font-playfair text-slate-900 dark:text-white mt-2">
                            {item.title}
                          </h3>
                          {item.student_name && (
                            <p className="text-xs text-slate-600 dark:text-[#A3A3A3] mt-0.5">
                              Student:{" "}
                              <span className="font-semibold text-slate-900 dark:text-white">{item.student_name}</span> (
                              {item.student_usn}) • Parent: {item.parent_name} ({item.parent_phone})
                            </p>
                          )}
                        </div>

                        <span
                          className={`px-3 py-1 rounded-full text-xs font-extrabold border ${
                            item.status === "PENDING_APPROVAL"
                              ? "bg-amber-500/15 text-amber-800 dark:text-amber-200 border-amber-500/35"
                              : item.status === "APPROVED"
                              ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-200 border-emerald-500/35"
                              : "bg-rose-500/15 text-rose-700 dark:text-rose-200 border-rose-500/35"
                          }`}
                        >
                          {item.status}
                        </span>
                      </div>

                      <div className="orbital-inset rounded-2xl p-4 space-y-1.5">
                        <p className="text-xs font-bold uppercase tracking-wider text-[#0891B2] dark:text-white flex items-center gap-1.5">
                          <Activity className="w-3.5 h-3.5" />
                          Explainable AI Reasoning Trace
                        </p>
                        {(item.reasoning_trace || []).map((step, i) => (
                          <p key={i} className="text-xs text-slate-700 dark:text-[#E5E5E5]">
                            <span className="font-bold text-[#3B52A8] dark:text-[#A3A3A3]">{i + 1}.</span> {step}
                          </p>
                        ))}
                      </div>

                      {item.category === "SMART_SUBSTITUTION" ? (
                        <div className="rounded-2xl border border-amber-500/35 bg-amber-500/10 p-4 space-y-2">
                          <p className="text-xs font-bold text-amber-900 dark:text-amber-200">
                            Proposed Conflict-Free Period Substitutions ({String(item.payload?.day_of_week || "TODAY")}):
                          </p>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                            {substitutions.map((s, idx) => (
                              <div key={idx} className="orbital-inset rounded-xl p-3 text-xs">
                                <p className="font-bold text-slate-900 dark:text-white">
                                  Period {String(s.period_number)} ({String(s.start_time)}–{String(s.end_time)}) •{" "}
                                  {String(s.course_code)}
                                </p>
                                <p className="text-slate-600 dark:text-[#A3A3A3] mt-0.5">Room {String(s.room)}</p>
                                <p className="text-emerald-700 dark:text-emerald-300 font-bold mt-1">
                                  Assigned Substitute: {String(s.substitute_faculty_name)}
                                </p>
                              </div>
                            ))}
                          </div>
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div>
                            <label className="block text-xs font-bold text-slate-700 dark:text-[#A3A3A3] mb-1">
                              Editable Draft — English
                            </label>
                            <textarea
                              rows={4}
                              disabled={item.status !== "PENDING_APPROVAL"}
                              value={draftEdits[item.id]?.en ?? item.draft_message_en}
                              onChange={(e) =>
                                setDraftEdits((prev) => ({
                                  ...prev,
                                  [item.id]: {
                                    en: e.target.value,
                                    local: prev[item.id]?.local ?? item.draft_message_local,
                                  },
                                }))
                              }
                              className="orbital-input w-full rounded-xl p-3 text-xs focus:outline-none focus:ring-2 focus:ring-[#02EEFF]/40"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-bold text-slate-700 dark:text-[#A3A3A3] mb-1">
                              Editable Draft — Regional ({item.target_language.toUpperCase()})
                            </label>
                            <textarea
                              rows={4}
                              disabled={item.status !== "PENDING_APPROVAL"}
                              value={draftEdits[item.id]?.local ?? item.draft_message_local}
                              onChange={(e) =>
                                setDraftEdits((prev) => ({
                                  ...prev,
                                  [item.id]: {
                                    en: prev[item.id]?.en ?? item.draft_message_en,
                                    local: e.target.value,
                                  },
                                }))
                              }
                              className="orbital-input w-full rounded-xl p-3 text-xs focus:outline-none focus:ring-2 focus:ring-[#02EEFF]/40"
                            />
                          </div>
                        </div>
                      )}

                      <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-300/40 dark:border-[#A3A3A3]/20">
                        {item.status === "PENDING_APPROVAL" ? (
                          <div className="flex items-center gap-2.5">
                            <button
                              type="button"
                              onClick={() => void handleApprove(item)}
                              className="cursor-pointer inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/35 border border-emerald-500/50 text-emerald-800 dark:text-emerald-200 text-xs font-bold transition"
                            >
                              <CheckCircle2 className="w-4 h-4" />
                              Approve &amp; Send
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleReject(item)}
                              className="cursor-pointer inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/30 border border-rose-500/40 text-rose-700 dark:text-rose-200 text-xs font-bold transition"
                            >
                              <XCircle className="w-4 h-4" />
                              Reject
                            </button>
                          </div>
                        ) : (
                          <div className="text-xs text-slate-500 dark:text-[#A3A3A3]">
                            {item.review_note} •{" "}
                            {item.reviewed_at ? new Date(item.reviewed_at).toLocaleString() : ""}
                          </div>
                        )}

                        {magicLink && (
                          <Link
                            href={magicLink}
                            target="_blank"
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#02EEFF]/15 dark:bg-[#A3A3A3]/15 border border-[#0891B2]/45 dark:border-[#A3A3A3]/40 text-[#0E7490] dark:text-white hover:bg-[#02EEFF]/25 dark:hover:bg-[#A3A3A3]/25 text-xs font-bold"
                          >
                            Open Passwordless Parent Magic Link
                            <ExternalLink className="w-3.5 h-3.5" />
                          </Link>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {section === "students" && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 orbital-glass rounded-3xl p-5 overflow-x-auto">
              <h2 className="text-base font-bold font-playfair text-slate-900 dark:text-white mb-3">
                Enrolled Students ({students.length})
              </h2>
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-300/40 dark:border-[#A3A3A3]/20 text-[#3B52A8] dark:text-[#A3A3A3]">
                  <tr>
                    <th className="py-2.5 pr-4">Student &amp; USN</th>
                    <th className="py-2.5 pr-4">Sem / Sec</th>
                    <th className="py-2.5 pr-4">Parent &amp; Lang</th>
                    <th className="py-2.5 pr-4">Avg Att</th>
                    <th className="py-2.5">Risk</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-300/30 dark:divide-[#A3A3A3]/15">
                  {students.map((st) => (
                    <tr key={String(st.id)}>
                      <td className="py-3 pr-4">
                        <p className="font-bold text-slate-900 dark:text-white">{String(st.full_name)}</p>
                        <p className="font-playfair text-[11px] text-[#0891B2] dark:text-white">{String(st.usn)}</p>
                      </td>
                      <td className="py-3 pr-4 text-slate-700 dark:text-[#E5E5E5]">
                        Sem {String(st.semester)} • {String(st.section)}
                      </td>
                      <td className="py-3 pr-4">
                        <p className="font-medium text-slate-800 dark:text-white">{String(st.parent_name)}</p>
                        <p className="text-[11px] text-slate-500 dark:text-[#A3A3A3]">
                          {String(st.parent_phone)} ({String(st.preferred_language).toUpperCase()})
                        </p>
                      </td>
                      <td className="py-3 pr-4 font-bold text-slate-900 dark:text-white">
                        {String(st.avg_attendance_pct ?? 100)}%
                      </td>
                      <td className="py-3">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${
                            st.risk_level === "HIGH" || st.risk_level === "CRITICAL"
                              ? "bg-rose-500/15 text-rose-700 dark:text-rose-200 border-rose-500/35"
                              : st.risk_level === "MEDIUM" || st.risk_level === "MODERATE"
                              ? "bg-amber-500/15 text-amber-800 dark:text-amber-200 border-amber-500/35"
                              : "bg-emerald-500/15 text-emerald-700 dark:text-emerald-200 border-emerald-500/35"
                          }`}
                        >
                          {String(st.risk_level)}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <form onSubmit={handleCreateStudent} className="orbital-glass rounded-3xl p-5 space-y-3 h-fit">
              <h3 className="text-sm font-bold font-playfair text-slate-900 dark:text-white flex items-center gap-1.5">
                <Plus className="w-4 h-4 text-[#0891B2] dark:text-white" /> Enroll New Student
              </h3>
              <input
                required
                placeholder="Full Name"
                value={newStudent.full_name}
                onChange={(e) => setNewStudent({ ...newStudent, full_name: e.target.value })}
                className="orbital-input w-full rounded-xl px-3 py-2 text-xs"
              />
              <input
                required
                type="email"
                placeholder="Student Email"
                value={newStudent.email}
                onChange={(e) => setNewStudent({ ...newStudent, email: e.target.value })}
                className="orbital-input w-full rounded-xl px-3 py-2 text-xs"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  required
                  placeholder="USN (e.g. 4AL23CS025)"
                  value={newStudent.usn}
                  onChange={(e) => setNewStudent({ ...newStudent, usn: e.target.value })}
                  className="orbital-input w-full rounded-xl px-3 py-2 text-xs"
                />
                <select
                  value={newStudent.preferred_language}
                  onChange={(e) => setNewStudent({ ...newStudent, preferred_language: e.target.value as LanguageCode })}
                  className="orbital-input w-full rounded-xl px-3 py-2 text-xs"
                >
                  <option value="en">Parent Lang: English</option>
                  <option value="kn">Parent Lang: Kannada (kn)</option>
                  <option value="hi">Parent Lang: Hindi (hi)</option>
                </select>
              </div>
              <input
                required
                placeholder="Parent Name"
                value={newStudent.parent_name}
                onChange={(e) => setNewStudent({ ...newStudent, parent_name: e.target.value })}
                className="orbital-input w-full rounded-xl px-3 py-2 text-xs"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  required
                  placeholder="Parent Phone"
                  value={newStudent.parent_phone}
                  onChange={(e) => setNewStudent({ ...newStudent, parent_phone: e.target.value })}
                  className="orbital-input w-full rounded-xl px-3 py-2 text-xs"
                />
                <input
                  required
                  type="email"
                  placeholder="Parent Email"
                  value={newStudent.parent_email}
                  onChange={(e) => setNewStudent({ ...newStudent, parent_email: e.target.value })}
                  className="orbital-input w-full rounded-xl px-3 py-2 text-xs"
                />
              </div>
              <button
                type="submit"
                className="cursor-pointer w-full rounded-xl bg-gradient-to-r from-[#02EEFF] to-[#7FA0FF] dark:from-white dark:to-[#A3A3A3] text-[#070B19] dark:text-[#0A0A0A] text-xs font-extrabold py-2.5"
              >
                Add Student &amp; Auto-Enroll
              </button>
            </form>
          </div>
        )}

        {section === "faculty" && (
          <div className="orbital-glass rounded-3xl p-5 overflow-x-auto">
            <h2 className="text-base font-bold font-playfair text-slate-900 dark:text-white mb-3">
              Department Faculty &amp; Leave Status ({facultyList.length})
            </h2>
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-300/40 dark:border-[#A3A3A3]/20 text-[#3B52A8] dark:text-[#A3A3A3]">
                <tr>
                  <th className="py-2.5 pr-4">Faculty Name</th>
                  <th className="py-2.5 pr-4">ID &amp; Designation</th>
                  <th className="py-2.5 pr-4">Qualified Subjects</th>
                  <th className="py-2.5 pr-4">Max Daily Periods</th>
                  <th className="py-2.5">Leave / Smart Substitution</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-300/30 dark:divide-[#A3A3A3]/15">
                {facultyList.map((f) => {
                  const onLeave = Boolean(f.is_on_leave);
                  const qualified = Array.isArray(f.subjects_qualified)
                    ? (f.subjects_qualified as string[]).join(", ")
                    : "";
                  return (
                    <tr key={String(f.id)}>
                      <td className="py-3 pr-4">
                        <p className="font-bold text-slate-900 dark:text-white">{String(f.full_name)}</p>
                        <p className="text-[11px] text-slate-500 dark:text-[#A3A3A3]">{String(f.email)}</p>
                      </td>
                      <td className="py-3 pr-4">
                        <p className="font-playfair text-[#0891B2] dark:text-white">{String(f.employee_id)}</p>
                        <p className="text-[11px] text-slate-500 dark:text-[#A3A3A3]">{String(f.designation)}</p>
                      </td>
                      <td className="py-3 pr-4 font-semibold text-[#3B52A8] dark:text-[#A3A3A3]">{qualified}</td>
                      <td className="py-3 pr-4 text-slate-700 dark:text-[#E5E5E5]">
                        {String(f.max_daily_periods)} periods/day
                      </td>
                      <td className="py-3">
                        <button
                          type="button"
                          onClick={() => void handleAdminToggleLeave(String(f.id), onLeave)}
                          className={`cursor-pointer px-3 py-1.5 rounded-xl font-bold border transition ${
                            onLeave
                              ? "bg-amber-500/20 text-amber-800 dark:text-amber-200 border-amber-500/50"
                              : "orbital-inset text-slate-700 dark:text-[#E5E5E5] hover:border-amber-500/45"
                          }`}
                        >
                          {onLeave ? "On Leave (Clear)" : "Mark On Leave (Run Agent)"}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {section === "courses" && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-4">
              {courses.map((c) => (
                <div key={String(c.id)} className="orbital-glass rounded-3xl p-5">
                  <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-[#4B64BF]/20 text-[#3B52A8] dark:bg-[#A3A3A3]/15 dark:text-[#A3A3A3]">
                    {String(c.code)} • Sem {String(c.semester)}
                    {String(c.section)}
                  </span>
                  <h3 className="text-base font-bold font-playfair text-slate-900 dark:text-white mt-2">
                    {String(c.title)}
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-[#A3A3A3] mt-1">
                    Faculty: {String(c.faculty_name)}
                  </p>
                  <p className="text-xs font-semibold text-slate-500 dark:text-[#A3A3A3] mt-2">
                    Enrolled Students: {String(c.enrolled_count)} • {String(c.credits)} Credits
                  </p>
                </div>
              ))}
            </div>

            <form onSubmit={handleCreateCourse} className="orbital-glass rounded-3xl p-5 space-y-3 h-fit">
              <h3 className="text-sm font-bold font-playfair text-slate-900 dark:text-white">Add Course</h3>
              <input
                required
                placeholder="Course Code (e.g. BCS504)"
                value={newCourse.code}
                onChange={(e) => setNewCourse({ ...newCourse, code: e.target.value })}
                className="orbital-input w-full rounded-xl px-3 py-2 text-xs"
              />
              <input
                required
                placeholder="Course Title"
                value={newCourse.title}
                onChange={(e) => setNewCourse({ ...newCourse, title: e.target.value })}
                className="orbital-input w-full rounded-xl px-3 py-2 text-xs"
              />
              <select
                value={newCourse.faculty_id}
                onChange={(e) => setNewCourse({ ...newCourse, faculty_id: e.target.value })}
                className="orbital-input w-full rounded-xl px-3 py-2 text-xs"
              >
                {facultyList.map((f) => (
                  <option key={String(f.id)} value={String(f.id)}>
                    {String(f.full_name)}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                className="cursor-pointer w-full rounded-xl bg-gradient-to-r from-[#02EEFF] to-[#7FA0FF] dark:from-white dark:to-[#A3A3A3] text-[#070B19] dark:text-[#0A0A0A] text-xs font-extrabold py-2.5"
              >
                Create Course
              </button>
            </form>
          </div>
        )}

        {section === "timetable" && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 orbital-glass rounded-3xl p-5 overflow-x-auto">
              <h2 className="text-base font-bold font-playfair text-slate-900 dark:text-white mb-3">
                Master Timetable (CSE Sem 5 Section A)
              </h2>
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-300/40 dark:border-[#A3A3A3]/20 text-[#3B52A8] dark:text-[#A3A3A3]">
                  <tr>
                    <th className="py-2 pr-3">Day</th>
                    <th className="py-2 pr-3">Period</th>
                    <th className="py-2 pr-3">Course</th>
                    <th className="py-2 pr-3">Room</th>
                    <th className="py-2">Assigned / Substitute Faculty</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-300/30 dark:divide-[#A3A3A3]/15">
                  {timetable.map((slot) => (
                    <tr key={String(slot.id)} className={slot.is_substituted ? "bg-amber-500/15" : ""}>
                      <td className="py-2.5 pr-3 font-bold text-slate-900 dark:text-white">
                        {String(slot.day_of_week)}
                      </td>
                      <td className="py-2.5 pr-3 text-slate-700 dark:text-[#E5E5E5]">
                        P{String(slot.period_number)} ({String(slot.start_time)}–{String(slot.end_time)})
                      </td>
                      <td className="py-2.5 pr-3 font-bold text-[#0891B2] dark:text-white">
                        {String(slot.course_code)}
                      </td>
                      <td className="py-2.5 pr-3 text-slate-600 dark:text-[#A3A3A3]">{String(slot.room)}</td>
                      <td className="py-2.5">
                        {slot.is_substituted ? (
                          <span className="font-bold text-amber-800 dark:text-amber-200">
                            Sub: {String(slot.substitute_faculty_name)} (for {String(slot.faculty_name)})
                          </span>
                        ) : (
                          <span className="text-slate-700 dark:text-[#E5E5E5]">{String(slot.faculty_name)}</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <form onSubmit={handleCreateTimetableSlot} className="orbital-glass rounded-3xl p-5 space-y-3 h-fit">
              <h3 className="text-sm font-bold font-playfair text-slate-900 dark:text-white">Upsert Timetable Slot</h3>
              <select
                value={newTimetableSlot.course_id}
                onChange={(e) => setNewTimetableSlot({ ...newTimetableSlot, course_id: e.target.value })}
                className="orbital-input w-full rounded-xl px-3 py-2 text-xs"
              >
                {courses.map((c) => (
                  <option key={String(c.id)} value={String(c.id)}>
                    {String(c.code)} — {String(c.title)}
                  </option>
                ))}
              </select>
              <select
                value={newTimetableSlot.faculty_id}
                onChange={(e) => setNewTimetableSlot({ ...newTimetableSlot, faculty_id: e.target.value })}
                className="orbital-input w-full rounded-xl px-3 py-2 text-xs"
              >
                {facultyList.map((f) => (
                  <option key={String(f.id)} value={String(f.id)}>
                    {String(f.full_name)}
                  </option>
                ))}
              </select>
              <div className="grid grid-cols-2 gap-2">
                <select
                  value={newTimetableSlot.day_of_week}
                  onChange={(e) => setNewTimetableSlot({ ...newTimetableSlot, day_of_week: e.target.value })}
                  className="orbital-input w-full rounded-xl px-3 py-2 text-xs"
                >
                  {["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY"].map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min={1}
                  max={8}
                  value={newTimetableSlot.period_number}
                  onChange={(e) =>
                    setNewTimetableSlot({ ...newTimetableSlot, period_number: Number(e.target.value) })
                  }
                  className="orbital-input w-full rounded-xl px-3 py-2 text-xs"
                />
              </div>
              <input
                placeholder="Room"
                value={newTimetableSlot.room}
                onChange={(e) => setNewTimetableSlot({ ...newTimetableSlot, room: e.target.value })}
                className="orbital-input w-full rounded-xl px-3 py-2 text-xs"
              />
              <button
                type="submit"
                className="cursor-pointer w-full rounded-xl bg-gradient-to-r from-[#02EEFF] to-[#7FA0FF] dark:from-white dark:to-[#A3A3A3] text-[#070B19] dark:text-[#0A0A0A] text-xs font-extrabold py-2.5"
              >
                Save Timetable Slot
              </button>
            </form>
          </div>
        )}

        {section === "events" && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-3">
              {events.map((ev) => (
                <div key={String(ev.id)} className="orbital-glass rounded-3xl p-4">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-[#4B64BF]/20 text-[#3B52A8] dark:bg-[#A3A3A3]/15 dark:text-[#A3A3A3]">
                      {String(ev.event_type)}
                    </span>
                    <span className="text-xs text-slate-500 dark:text-[#A3A3A3]">{String(ev.location)}</span>
                  </div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white mt-1.5">{String(ev.title)}</h3>
                  <p className="text-xs text-slate-600 dark:text-[#A3A3A3] mt-0.5">{String(ev.description)}</p>
                  <p className="text-[11px] text-[#3B52A8] dark:text-[#A3A3A3] mt-2">
                    {new Date(String(ev.start_time)).toLocaleString()}
                  </p>
                </div>
              ))}
            </div>

            <form onSubmit={handleCreateEvent} className="orbital-glass rounded-3xl p-5 space-y-3 h-fit">
              <h3 className="text-sm font-bold font-playfair text-slate-900 dark:text-white">
                Publish Campus Event / Exam
              </h3>
              <input
                required
                placeholder="Event Title"
                value={newEvent.title}
                onChange={(e) => setNewEvent({ ...newEvent, title: e.target.value })}
                className="orbital-input w-full rounded-xl px-3 py-2 text-xs"
              />
              <select
                value={newEvent.event_type}
                onChange={(e) => setNewEvent({ ...newEvent, event_type: e.target.value })}
                className="orbital-input w-full rounded-xl px-3 py-2 text-xs"
              >
                <option value="COLLEGE_EVENT">COLLEGE_EVENT</option>
                <option value="EXAM">EXAM</option>
                <option value="LIVE_CLASS">LIVE_CLASS</option>
                <option value="COURSE_SESSION">COURSE_SESSION</option>
              </select>
              <textarea
                rows={2}
                placeholder="Description"
                value={newEvent.description}
                onChange={(e) => setNewEvent({ ...newEvent, description: e.target.value })}
                className="orbital-input w-full rounded-xl px-3 py-2 text-xs"
              />
              <input
                placeholder="Location"
                value={newEvent.location}
                onChange={(e) => setNewEvent({ ...newEvent, location: e.target.value })}
                className="orbital-input w-full rounded-xl px-3 py-2 text-xs"
              />
              <input
                type="datetime-local"
                value={newEvent.start_time}
                onChange={(e) => setNewEvent({ ...newEvent, start_time: e.target.value })}
                className="orbital-input w-full rounded-xl px-3 py-2 text-xs"
              />
              <button
                type="submit"
                className="cursor-pointer w-full rounded-xl bg-gradient-to-r from-[#02EEFF] to-[#7FA0FF] dark:from-white dark:to-[#A3A3A3] text-[#070B19] dark:text-[#0A0A0A] text-xs font-extrabold py-2.5"
              >
                Create &amp; Sync to Calendars
              </button>
            </form>
          </div>
        )}

        {section === "ledger" && (
          <div className="space-y-6">
            <div className="orbital-glass rounded-3xl p-5 overflow-x-auto">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                <div>
                  <h2 className="text-base font-bold font-playfair text-slate-900 dark:text-white">
                    Monthly SMS Parent Reports ({smsLogs.length})
                  </h2>
                  <p className="text-xs text-slate-600 dark:text-[#A3A3A3]">
                    Fast2SMS dispatch receipts and live passwordless parent report links
                  </p>
                </div>
                <button
                  type="button"
                  disabled={dispatchingSms}
                  onClick={() => void handleDispatchMonthlySms()}
                  className="cursor-pointer inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#02EEFF] to-[#7FA0FF] dark:from-white dark:to-[#A3A3A3] text-[#070B19] dark:text-[#0A0A0A] text-xs font-extrabold disabled:opacity-60"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  {dispatchingSms ? "Sending SMS..." : "Dispatch SMS Reports Now"}
                </button>
              </div>
              {smsLogs.length === 0 ? (
                <p className="text-xs text-slate-600 dark:text-[#A3A3A3] py-4">
                  No SMS reports dispatched yet. Click &ldquo;Dispatch SMS Reports Now&rdquo; to generate monthly
                  report links and SMS payloads.
                </p>
              ) : (
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-300/40 dark:border-[#A3A3A3]/20 text-[#3B52A8] dark:text-[#A3A3A3]">
                    <tr>
                      <th className="py-2 pr-4">Student &amp; USN</th>
                      <th className="py-2 pr-4">Parent Phone</th>
                      <th className="py-2 pr-4">Metrics</th>
                      <th className="py-2 pr-4">SMS Status</th>
                      <th className="py-2">Report Link</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-300/30 dark:divide-[#A3A3A3]/15">
                    {smsLogs.map((log, idx) => {
                      const status = log.sms_receipt?.status || "UNKNOWN";
                      const rawUrl = log.report_url || "";
                      const token = log.token || (rawUrl.includes("token=") ? rawUrl.split("token=")[1] : "");
                      return (
                        <tr key={`${log.student_usn}-${idx}`}>
                          <td className="py-3 pr-4">
                            <p className="font-bold text-slate-900 dark:text-white">{log.student_name}</p>
                            <p className="text-[11px] text-slate-500 dark:text-[#A3A3A3]">{log.student_usn}</p>
                          </td>
                          <td className="py-3 pr-4 text-slate-700 dark:text-[#E5E5E5]">{log.parent_phone}</td>
                          <td className="py-3 pr-4 text-slate-700 dark:text-[#E5E5E5]">
                            {log.month || "Monthly"}
                            {log.attendance_pct !== undefined ? ` • ${log.attendance_pct}% Att` : ""}
                            {log.overall_grade ? ` • Grade ${log.overall_grade}` : ""}
                          </td>
                          <td className="py-3 pr-4">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                                  status === "SENT_VIA_SMS"
                                    ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-200 border-emerald-500/35"
                                    : status === "FAILED"
                                    ? "bg-rose-500/15 text-rose-700 dark:text-rose-200 border-rose-500/35"
                                    : "bg-[#02EEFF]/15 dark:bg-[#A3A3A3]/15 text-[#0E7490] dark:text-white border-[#0891B2]/35 dark:border-[#A3A3A3]/35"
                                }`}
                              >
                                {status}
                              </span>
                              {log.acknowledged && (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold border bg-emerald-500/15 text-emerald-700 dark:text-emerald-200 border-emerald-500/35">
                                  ACKNOWLEDGED
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-3">
                            {token ? (
                              <Link
                                href={`/parent-ack?token=${encodeURIComponent(token)}`}
                                target="_blank"
                                className="text-[#0891B2] dark:text-white hover:opacity-80 font-semibold inline-flex items-center gap-1"
                              >
                                Open Report <ExternalLink className="w-3 h-3" />
                              </Link>
                            ) : (
                              <span className="text-slate-500 dark:text-[#A3A3A3]">—</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>

            <div className="orbital-glass rounded-3xl p-5 overflow-x-auto">
              <h2 className="text-base font-bold font-playfair text-slate-900 dark:text-white mb-3">
                Parent Communications Ledger
              </h2>
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-300/40 dark:border-[#A3A3A3]/20 text-[#3B52A8] dark:text-[#A3A3A3]">
                  <tr>
                    <th className="py-2 pr-4">Student &amp; Parent</th>
                    <th className="py-2 pr-4">Type &amp; Lang</th>
                    <th className="py-2 pr-4">Status</th>
                    <th className="py-2 pr-4">Parent Feedback Note</th>
                    <th className="py-2">Magic Link</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-300/30 dark:divide-[#A3A3A3]/15">
                  {parentComms.map((pc) => (
                    <tr key={String(pc.id)}>
                      <td className="py-3 pr-4">
                        <p className="font-bold text-slate-900 dark:text-white">{String(pc.student_name)}</p>
                        <p className="text-[11px] text-slate-500 dark:text-[#A3A3A3]">
                          {String(pc.parent_name)} • {String(pc.recipient_phone)}
                        </p>
                      </td>
                      <td className="py-3 pr-4 text-slate-700 dark:text-[#E5E5E5]">
                        {String(pc.communication_type)} ({String(pc.language).toUpperCase()})
                      </td>
                      <td className="py-3 pr-4">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                            pc.status === "ACKNOWLEDGED"
                              ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-200 border-emerald-500/35"
                              : pc.status === "SENT"
                              ? "bg-[#02EEFF]/15 text-[#0E7490] dark:text-white border-[#0891B2]/35"
                              : "bg-amber-500/15 text-amber-800 dark:text-amber-200 border-amber-500/35"
                          }`}
                        >
                          {String(pc.status)}
                        </span>
                      </td>
                      <td className="py-3 pr-4 text-slate-600 dark:text-[#A3A3A3]">
                        {pc.parent_feedback_note ? String(pc.parent_feedback_note) : "—"}
                        {pc.callback_requested ? " (Callback Requested)" : ""}
                      </td>
                      <td className="py-3">
                        <Link
                          href={`/parent-ack?token=${String(pc.ack_token)}`}
                          target="_blank"
                          className="text-[#0891B2] dark:text-white hover:opacity-80 font-semibold inline-flex items-center gap-1"
                        >
                          Open <ExternalLink className="w-3 h-3" />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="orbital-glass rounded-3xl p-5 overflow-x-auto">
              <h2 className="text-base font-bold font-playfair text-slate-900 dark:text-white mb-3">
                System Audit Logs
              </h2>
              <div className="space-y-2 text-xs">
                {auditLogs.map((al) => (
                  <div
                    key={String(al.id)}
                    className="orbital-inset rounded-xl px-3.5 py-2.5 flex flex-wrap justify-between gap-2"
                  >
                    <div>
                      <span className="font-bold text-[#0891B2] dark:text-white">{String(al.action)}</span>{" "}
                      <span className="text-slate-600 dark:text-[#A3A3A3]">
                        by {String(al.actor_name || al.actor_role)} on {String(al.entity_type)}
                      </span>
                    </div>
                    <span className="text-slate-500 dark:text-[#A3A3A3]">
                      {new Date(String(al.created_at)).toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </main>
    </ProSignInAnimation>
  );
}

export default function AdminPortalPage() {
  return (
    <RoleGuard allowedRole="ADMIN">
      <AdminPortalContent />
    </RoleGuard>
  );
}
