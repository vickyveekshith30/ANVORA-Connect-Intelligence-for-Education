"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Activity,
  Bot,
  CalendarPlus,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileCheck2,
  GraduationCap,
  LogOut,
  Plus,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Users,
  XCircle,
  BookOpen,
} from "lucide-react";
import { RoleGuard } from "@/components/RoleGuard";
import { apiRequest } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import type { AgentApprovalItem, LanguageCode } from "@/lib/types";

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

  // Editable bilingual message drafts per approval card
  const [draftEdits, setDraftEdits] = useState<Record<string, { en: string; local: string }>>({});
  const [generatedLinks, setGeneratedLinks] = useState<Record<string, string>>({});

  // Quick Add Forms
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
    try {
      const [ov, ap, st, fac, crs, tt, ev, pc, al] = await Promise.all([
        apiRequest<AdminOverview>("/api/v1/admin/overview"),
        apiRequest<{ approvals: AgentApprovalItem[] }>("/api/v1/approvals"),
        apiRequest<{ students: Array<Record<string, unknown>> }>("/api/v1/admin/students"),
        apiRequest<{ faculty: Array<Record<string, unknown>> }>("/api/v1/admin/faculty"),
        apiRequest<{ courses: Array<Record<string, unknown>> }>("/api/v1/admin/courses"),
        apiRequest<{ slots: Array<Record<string, unknown>> }>("/api/v1/admin/timetable"),
        apiRequest<{ events: Array<Record<string, unknown>> }>("/api/v1/admin/events"),
        apiRequest<{ communications: Array<Record<string, unknown>> }>("/api/v1/admin/parent-communications"),
        apiRequest<{ audit_logs: Array<Record<string, unknown>> }>("/api/v1/admin/audit-logs"),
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

      setDraftEdits((prev) => {
        const next = { ...prev };
        for (const a of ap.approvals) {
          if (!next[a.id]) {
            next[a.id] = { en: a.draft_message_en, local: a.draft_message_local };
          }
        }
        return next;
      });
      if (!newCourse.faculty_id && fac.faculty.length > 0) {
        setNewCourse((prev) => ({ ...prev, faculty_id: String(fac.faculty[0].id) }));
      }
      if (!newTimetableSlot.course_id && crs.courses.length > 0) {
        setNewTimetableSlot((prev) => ({
          ...prev,
          course_id: String(crs.courses[0].id),
          faculty_id: String(crs.courses[0].faculty_id),
        }));
      }
    } finally {
      setLoading(false);
    }
  }, [newCourse.faculty_id, newTimetableSlot.course_id]);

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
  };

  const handleReject = async (item: AgentApprovalItem) => {
    await apiRequest(`/api/v1/approvals/${item.id}/reject`, {
      method: "POST",
      body: JSON.stringify({ review_note: "Rejected by Admin" }),
    });
    setToast(`Rejected card: ${item.title}`);
    await loadAll();
  };

  const handleRunAgent = async (kind: "digest" | "deadline" | "substitution" | "reset") => {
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
      const res = await apiRequest<{ checked_faculty_count: number }>("/api/v1/admin/timetable/conflict-check?day_of_week=FRIDAY", {
        method: "POST",
      });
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
  };

  const handleAdminToggleLeave = async (facId: string, currentLeave: boolean) => {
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
  };

  const handleCreateStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiRequest("/api/v1/admin/students", { method: "POST", body: JSON.stringify(newStudent) });
    setToast(`Enrolled student ${newStudent.full_name} (${newStudent.usn}).`);
    setNewStudent({ ...newStudent, full_name: "", email: "", usn: "", parent_name: "", parent_phone: "", parent_email: "" });
    await loadAll();
  };

  const handleCreateCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiRequest("/api/v1/admin/courses", { method: "POST", body: JSON.stringify(newCourse) });
    setToast(`Created course ${newCourse.code}: ${newCourse.title}.`);
    setNewCourse({ ...newCourse, code: "", title: "" });
    await loadAll();
  };

  const handleCreateTimetableSlot = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiRequest("/api/v1/admin/timetable", { method: "POST", body: JSON.stringify(newTimetableSlot) });
    setToast(`Saved ${newTimetableSlot.day_of_week} Period ${newTimetableSlot.period_number} slot.`);
    await loadAll();
  };

  const handleCreateEvent = async (e: React.FormEvent) => {
    e.preventDefault();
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
  };

  if (loading || !overview) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="h-9 w-9 rounded-full border-2 border-indigo-600 border-t-transparent animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Admin Header */}
      <header className="bg-slate-950 text-white px-5 md:px-8 py-4 flex flex-wrap items-center justify-between gap-4 border-b border-slate-800">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-indigo-600 flex items-center justify-center">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-base font-bold">CampusPulse AI — Admin Control Center</h1>
            <p className="text-xs text-slate-400">
              {user?.full_name} • Institutional Governance &amp; HITL Agent Orchestration
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleRunAgent("digest")}
            className="px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs font-bold transition"
          >
            Run Monthly Digest Agent
          </button>
          <button
            type="button"
            onClick={() => void handleRunAgent("deadline")}
            className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-xs font-bold transition"
          >
            Run 48h Deadline Sweep
          </button>
          <button
            type="button"
            onClick={() => void handleRunAgent("substitution")}
            className="px-3 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold transition"
          >
            Check Timetable Conflicts
          </button>
          <button
            type="button"
            onClick={() => void handleRunAgent("reset")}
            className="inline-flex items-center gap-1 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold"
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
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-rose-600 text-xs font-semibold transition"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </div>
      </header>

      <main className="max-w-7xl mx-auto p-5 md:p-8 space-y-6">
        {toast && (
          <div className="rounded-2xl bg-indigo-950 text-white px-5 py-3 text-xs md:text-sm font-medium flex items-center justify-between gap-4 shadow-md">
            <span className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-300 shrink-0" />
              {toast}
            </span>
            <button type="button" onClick={() => setToast(null)} className="text-indigo-200 hover:text-white text-xs">
              Dismiss
            </button>
          </div>
        )}

        {/* Overview KPI Row */}
        <section className="grid grid-cols-2 md:grid-cols-4 xl:grid-cols-6 gap-3.5">
          {[
            { label: "Pending HITL", val: overview.pending_approvals, tone: "text-amber-600" },
            { label: "At-Risk Students", val: `${overview.at_risk_students}/${overview.total_students}`, tone: "text-rose-600" },
            { label: "Faculty On Leave", val: `${overview.faculty_on_leave}/${overview.total_faculty}`, tone: "text-indigo-600" },
            { label: "Active Substitutions", val: overview.active_substitutions, tone: "text-emerald-600" },
            { label: "Parent Alerts Sent", val: overview.parent_sent, tone: "text-sky-600" },
            { label: "Parent Acknowledged", val: overview.parent_acknowledged, tone: "text-emerald-700" },
          ].map((k) => (
            <div key={k.label} className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
              <p className="text-[11px] font-semibold text-slate-500">{k.label}</p>
              <p className={`text-2xl font-extrabold mt-1 ${k.tone}`}>{k.val}</p>
            </div>
          ))}
        </section>

        {/* Top Operations Navigation Tabs */}
        <nav className="flex flex-wrap items-center gap-2 bg-white p-2 rounded-2xl border border-slate-200 shadow-sm">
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
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition ${
                  section === tab.id
                    ? "bg-indigo-600 text-white shadow-sm"
                    : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                <Icon className="w-4 h-4" />
                {tab.label}
              </button>
            );
          })}
        </nav>

        {/* ===================== SECTION 1: CENTRAL HITL APPROVAL QUEUE ===================== */}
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
                    className={`px-3.5 py-1.5 rounded-full text-xs font-bold border transition ${
                      hitlFilter === f.id
                        ? "bg-slate-900 text-white border-slate-900"
                        : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => void loadAll()}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 hover:text-indigo-700"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Refresh Queue
              </button>
            </div>

            {filteredApprovals.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-2">
                <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto" />
                <p className="text-sm font-bold text-slate-900">Queue Clear for This Filter</p>
                <p className="text-xs text-slate-500">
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
                    <div key={item.id} className="bg-white rounded-3xl border border-slate-200 p-6 shadow-sm space-y-4">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-[11px] font-extrabold uppercase px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
                              {item.agent_type.replace("_", " ")}
                            </span>
                            <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700">
                              {item.category.replace("_", " ")}
                            </span>
                            <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700">
                              {confPct}% AI Confidence
                            </span>
                          </div>
                          <h3 className="text-lg font-bold text-slate-900 mt-2">{item.title}</h3>
                          {item.student_name && (
                            <p className="text-xs text-slate-600 mt-0.5">
                              Student: <span className="font-semibold">{item.student_name}</span> ({item.student_usn}) •
                              Parent: {item.parent_name} ({item.parent_phone})
                            </p>
                          )}
                        </div>

                        <span
                          className={`px-3 py-1 rounded-full text-xs font-extrabold ${
                            item.status === "PENDING_APPROVAL"
                              ? "bg-amber-100 text-amber-800"
                              : item.status === "APPROVED"
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-rose-100 text-rose-800"
                          }`}
                        >
                          {item.status}
                        </span>
                      </div>

                      {/* Explainable AI Reasoning Trace */}
                      <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-1.5">
                        <p className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
                          <Activity className="w-3.5 h-3.5 text-indigo-600" />
                          Explainable AI Reasoning Trace
                        </p>
                        {item.reasoning_trace.map((step, i) => (
                          <p key={i} className="text-xs text-slate-700">
                            <span className="font-bold text-indigo-600">{i + 1}.</span> {step}
                          </p>
                        ))}
                      </div>

                      {/* Smart Substitution Slots Table OR Bilingual Draft Editors */}
                      {item.category === "SMART_SUBSTITUTION" ? (
                        <div className="rounded-2xl border border-amber-200 bg-amber-50/50 p-4 space-y-2">
                          <p className="text-xs font-bold text-amber-900">
                            Proposed Conflict-Free Period Substitutions ({String(item.payload?.day_of_week || "TODAY")}):
                          </p>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                            {substitutions.map((s, idx) => (
                              <div key={idx} className="rounded-xl bg-white border border-amber-200 p-3 text-xs">
                                <p className="font-bold text-slate-900">
                                  Period {String(s.period_number)} ({String(s.start_time)}–{String(s.end_time)}) •{" "}
                                  {String(s.course_code)}
                                </p>
                                <p className="text-slate-600 mt-0.5">Room {String(s.room)}</p>
                                <p className="text-emerald-700 font-bold mt-1">
                                  Assigned Substitute: {String(s.substitute_faculty_name)}
                                </p>
                              </div>
                            ))}
                          </div>
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div>
                            <label className="block text-xs font-bold text-slate-700 mb-1">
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
                              className="w-full rounded-xl border border-slate-200 p-3 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-bold text-slate-700 mb-1">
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
                              className="w-full rounded-xl border border-slate-200 p-3 text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                            />
                          </div>
                        </div>
                      )}

                      {/* Action Footer */}
                      <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
                        {item.status === "PENDING_APPROVAL" ? (
                          <div className="flex items-center gap-2.5">
                            <button
                              type="button"
                              onClick={() => void handleApprove(item)}
                              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-sm transition"
                            >
                              <CheckCircle2 className="w-4 h-4" />
                              Approve &amp; Send
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleReject(item)}
                              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold transition"
                            >
                              <XCircle className="w-4 h-4" />
                              Reject
                            </button>
                          </div>
                        ) : (
                          <div className="text-xs text-slate-500">
                            {item.review_note} •{" "}
                            {item.reviewed_at ? new Date(item.reviewed_at).toLocaleString() : ""}
                          </div>
                        )}

                        {magicLink && (
                          <Link
                            href={magicLink}
                            target="_blank"
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-700 hover:bg-indigo-100 text-xs font-bold"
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

        {/* ===================== SECTION 2: STUDENTS ===================== */}
        {section === "students" && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm overflow-x-auto">
              <h2 className="text-base font-bold text-slate-900 mb-3">Enrolled Students ({students.length})</h2>
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 text-slate-500">
                  <tr>
                    <th className="py-2.5 pr-4">Student &amp; USN</th>
                    <th className="py-2.5 pr-4">Sem / Sec</th>
                    <th className="py-2.5 pr-4">Parent &amp; Lang</th>
                    <th className="py-2.5 pr-4">Avg Att</th>
                    <th className="py-2.5">Risk</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {students.map((st) => (
                    <tr key={String(st.id)}>
                      <td className="py-3 pr-4">
                        <p className="font-bold text-slate-900">{String(st.full_name)}</p>
                        <p className="font-mono text-[11px] text-slate-500">{String(st.usn)}</p>
                      </td>
                      <td className="py-3 pr-4">
                        Sem {String(st.semester)} • {String(st.section)}
                      </td>
                      <td className="py-3 pr-4">
                        <p className="font-medium text-slate-800">{String(st.parent_name)}</p>
                        <p className="text-[11px] text-slate-500">
                          {String(st.parent_phone)} ({String(st.preferred_language).toUpperCase()})
                        </p>
                      </td>
                      <td className="py-3 pr-4 font-bold">{String(st.avg_attendance_pct ?? 100)}%</td>
                      <td className="py-3">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                            st.risk_level === "HIGH" || st.risk_level === "CRITICAL"
                              ? "bg-rose-100 text-rose-800"
                              : st.risk_level === "MEDIUM" || st.risk_level === "MODERATE"
                              ? "bg-amber-100 text-amber-800"
                              : "bg-emerald-100 text-emerald-800"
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

            <form
              onSubmit={handleCreateStudent}
              className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3"
            >
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <Plus className="w-4 h-4 text-indigo-600" /> Enroll New Student
              </h3>
              <input
                required
                placeholder="Full Name"
                value={newStudent.full_name}
                onChange={(e) => setNewStudent({ ...newStudent, full_name: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
              />
              <input
                required
                type="email"
                placeholder="Student Email"
                value={newStudent.email}
                onChange={(e) => setNewStudent({ ...newStudent, email: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  required
                  placeholder="USN (e.g. 4AL23CS025)"
                  value={newStudent.usn}
                  onChange={(e) => setNewStudent({ ...newStudent, usn: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
                <select
                  value={newStudent.preferred_language}
                  onChange={(e) => setNewStudent({ ...newStudent, preferred_language: e.target.value as LanguageCode })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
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
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  required
                  placeholder="Parent Phone"
                  value={newStudent.parent_phone}
                  onChange={(e) => setNewStudent({ ...newStudent, parent_phone: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
                <input
                  required
                  type="email"
                  placeholder="Parent Email"
                  value={newStudent.parent_email}
                  onChange={(e) => setNewStudent({ ...newStudent, parent_email: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
              </div>
              <button
                type="submit"
                className="w-full rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold py-2.5"
              >
                Add Student &amp; Auto-Enroll
              </button>
            </form>
          </div>
        )}

        {/* ===================== SECTION 3: FACULTY ===================== */}
        {section === "faculty" && (
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm overflow-x-auto">
            <h2 className="text-base font-bold text-slate-900 mb-3">
              Department Faculty &amp; Leave Status ({facultyList.length})
            </h2>
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 text-slate-500">
                <tr>
                  <th className="py-2.5 pr-4">Faculty Name</th>
                  <th className="py-2.5 pr-4">ID &amp; Designation</th>
                  <th className="py-2.5 pr-4">Qualified Subjects</th>
                  <th className="py-2.5 pr-4">Max Daily Periods</th>
                  <th className="py-2.5">Leave / Smart Substitution</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {facultyList.map((f) => {
                  const onLeave = Boolean(f.is_on_leave);
                  const qualified = Array.isArray(f.subjects_qualified)
                    ? (f.subjects_qualified as string[]).join(", ")
                    : "";
                  return (
                    <tr key={String(f.id)}>
                      <td className="py-3 pr-4">
                        <p className="font-bold text-slate-900">{String(f.full_name)}</p>
                        <p className="text-[11px] text-slate-500">{String(f.email)}</p>
                      </td>
                      <td className="py-3 pr-4">
                        <p className="font-mono">{String(f.employee_id)}</p>
                        <p className="text-[11px] text-slate-500">{String(f.designation)}</p>
                      </td>
                      <td className="py-3 pr-4 font-semibold text-indigo-700">{qualified}</td>
                      <td className="py-3 pr-4">{String(f.max_daily_periods)} periods/day</td>
                      <td className="py-3">
                        <button
                          type="button"
                          onClick={() => void handleAdminToggleLeave(String(f.id), onLeave)}
                          className={`px-3 py-1.5 rounded-xl font-bold transition ${
                            onLeave
                              ? "bg-amber-500 text-slate-950"
                              : "bg-slate-100 hover:bg-amber-100 text-slate-700"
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

        {/* ===================== SECTION 4: COURSES ===================== */}
        {section === "courses" && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-4">
              {courses.map((c) => (
                <div key={String(c.id)} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
                  <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700">
                    {String(c.code)} • Sem {String(c.semester)}{String(c.section)}
                  </span>
                  <h3 className="text-base font-bold text-slate-900 mt-2">{String(c.title)}</h3>
                  <p className="text-xs text-slate-600 mt-1">Faculty: {String(c.faculty_name)}</p>
                  <p className="text-xs font-semibold text-slate-500 mt-2">
                    Enrolled Students: {String(c.enrolled_count)} • {String(c.credits)} Credits
                  </p>
                </div>
              ))}
            </div>

            <form
              onSubmit={handleCreateCourse}
              className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3"
            >
              <h3 className="text-sm font-bold text-slate-900">Add Course</h3>
              <input
                required
                placeholder="Course Code (e.g. BCS504)"
                value={newCourse.code}
                onChange={(e) => setNewCourse({ ...newCourse, code: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
              />
              <input
                required
                placeholder="Course Title"
                value={newCourse.title}
                onChange={(e) => setNewCourse({ ...newCourse, title: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
              />
              <select
                value={newCourse.faculty_id}
                onChange={(e) => setNewCourse({ ...newCourse, faculty_id: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
              >
                {facultyList.map((f) => (
                  <option key={String(f.id)} value={String(f.id)}>
                    {String(f.full_name)}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                className="w-full rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold py-2.5"
              >
                Create Course
              </button>
            </form>
          </div>
        )}

        {/* ===================== SECTION 5: MASTER TIMETABLE ===================== */}
        {section === "timetable" && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm overflow-x-auto">
              <h2 className="text-base font-bold text-slate-900 mb-3">
                Master Timetable (CSE Sem 5 Section A)
              </h2>
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 text-slate-500">
                  <tr>
                    <th className="py-2 pr-3">Day</th>
                    <th className="py-2 pr-3">Period</th>
                    <th className="py-2 pr-3">Course</th>
                    <th className="py-2 pr-3">Room</th>
                    <th className="py-2">Assigned / Substitute Faculty</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {timetable.map((slot) => (
                    <tr key={String(slot.id)} className={slot.is_substituted ? "bg-amber-50/70" : ""}>
                      <td className="py-2.5 pr-3 font-bold">{String(slot.day_of_week)}</td>
                      <td className="py-2.5 pr-3">
                        P{String(slot.period_number)} ({String(slot.start_time)}–{String(slot.end_time)})
                      </td>
                      <td className="py-2.5 pr-3 font-bold text-indigo-700">
                        {String(slot.course_code)}
                      </td>
                      <td className="py-2.5 pr-3">{String(slot.room)}</td>
                      <td className="py-2.5">
                        {slot.is_substituted ? (
                          <span className="font-bold text-amber-900">
                            Sub: {String(slot.substitute_faculty_name)} (for {String(slot.faculty_name)})
                          </span>
                        ) : (
                          <span>{String(slot.faculty_name)}</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <form
              onSubmit={handleCreateTimetableSlot}
              className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3"
            >
              <h3 className="text-sm font-bold text-slate-900">Upsert Timetable Slot</h3>
              <select
                value={newTimetableSlot.course_id}
                onChange={(e) => setNewTimetableSlot({ ...newTimetableSlot, course_id: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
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
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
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
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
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
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                />
              </div>
              <input
                placeholder="Room"
                value={newTimetableSlot.room}
                onChange={(e) => setNewTimetableSlot({ ...newTimetableSlot, room: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
              />
              <button
                type="submit"
                className="w-full rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold py-2.5"
              >
                Save Timetable Slot
              </button>
            </form>
          </div>
        )}

        {/* ===================== SECTION 6: COLLEGE EVENTS ===================== */}
        {section === "events" && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 space-y-3">
              {events.map((ev) => (
                <div key={String(ev.id)} className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700">
                      {String(ev.event_type)}
                    </span>
                    <span className="text-xs text-slate-500">{String(ev.location)}</span>
                  </div>
                  <h3 className="text-sm font-bold text-slate-900 mt-1.5">{String(ev.title)}</h3>
                  <p className="text-xs text-slate-600 mt-0.5">{String(ev.description)}</p>
                  <p className="text-[11px] text-slate-500 mt-2">
                    {new Date(String(ev.start_time)).toLocaleString()}
                  </p>
                </div>
              ))}
            </div>

            <form
              onSubmit={handleCreateEvent}
              className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3 h-fit"
            >
              <h3 className="text-sm font-bold text-slate-900">Publish Campus Event / Exam</h3>
              <input
                required
                placeholder="Event Title"
                value={newEvent.title}
                onChange={(e) => setNewEvent({ ...newEvent, title: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
              />
              <select
                value={newEvent.event_type}
                onChange={(e) => setNewEvent({ ...newEvent, event_type: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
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
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
              />
              <input
                placeholder="Location"
                value={newEvent.location}
                onChange={(e) => setNewEvent({ ...newEvent, location: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
              />
              <input
                type="datetime-local"
                value={newEvent.start_time}
                onChange={(e) => setNewEvent({ ...newEvent, start_time: e.target.value })}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
              />
              <button
                type="submit"
                className="w-full rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold py-2.5"
              >
                Create &amp; Sync to Calendars
              </button>
            </form>
          </div>
        )}

        {/* ===================== SECTION 7: PARENT & AUDIT LEDGER ===================== */}
        {section === "ledger" && (
          <div className="space-y-6">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm overflow-x-auto">
              <h2 className="text-base font-bold text-slate-900 mb-3">Parent Communications Ledger</h2>
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 text-slate-500">
                  <tr>
                    <th className="py-2 pr-4">Student &amp; Parent</th>
                    <th className="py-2 pr-4">Type &amp; Lang</th>
                    <th className="py-2 pr-4">Status</th>
                    <th className="py-2 pr-4">Parent Feedback Note</th>
                    <th className="py-2">Magic Link</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {parentComms.map((pc) => (
                    <tr key={String(pc.id)}>
                      <td className="py-3 pr-4">
                        <p className="font-bold text-slate-900">{String(pc.student_name)}</p>
                        <p className="text-[11px] text-slate-500">
                          {String(pc.parent_name)} • {String(pc.recipient_phone)}
                        </p>
                      </td>
                      <td className="py-3 pr-4">
                        {String(pc.communication_type)} ({String(pc.language).toUpperCase()})
                      </td>
                      <td className="py-3 pr-4">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            pc.status === "ACKNOWLEDGED"
                              ? "bg-emerald-100 text-emerald-800"
                              : pc.status === "SENT"
                              ? "bg-sky-100 text-sky-800"
                              : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          {String(pc.status)}
                        </span>
                      </td>
                      <td className="py-3 pr-4 text-slate-600">
                        {pc.parent_feedback_note ? String(pc.parent_feedback_note) : "—"}
                        {pc.callback_requested ? " (Callback Requested)" : ""}
                      </td>
                      <td className="py-3">
                        <Link
                          href={`/parent-ack?token=${String(pc.ack_token)}`}
                          target="_blank"
                          className="text-indigo-600 hover:underline font-semibold inline-flex items-center gap-1"
                        >
                          Open <ExternalLink className="w-3 h-3" />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm overflow-x-auto">
              <h2 className="text-base font-bold text-slate-900 mb-3">System Audit Logs</h2>
              <div className="space-y-2 text-xs">
                {auditLogs.map((al) => (
                  <div key={String(al.id)} className="rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-2.5 flex flex-wrap justify-between gap-2">
                    <div>
                      <span className="font-bold text-indigo-700">{String(al.action)}</span>{" "}
                      <span className="text-slate-600">
                        by {String(al.actor_name || al.actor_role)} on {String(al.entity_type)}
                      </span>
                    </div>
                    <span className="text-slate-400">{new Date(String(al.created_at)).toLocaleString()}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

export default function AdminPortalPage() {
  return (
    <RoleGuard allowedRole="ADMIN">
      <AdminPortalContent />
    </RoleGuard>
  );
}
