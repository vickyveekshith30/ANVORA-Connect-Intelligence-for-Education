"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Bot,
  CalendarOff,
  CheckCircle2,
  ClipboardCheck,
  FilePlus2,
  GraduationCap,
  LogOut,
  MessageSquarePlus,
  Sparkles,
  Users,
  XCircle,
  BookOpen,
} from "lucide-react";
import { RoleGuard } from "@/components/RoleGuard";
import { apiRequest } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import type { AgentApprovalItem, RiskLevel } from "@/lib/types";

interface FacultyProfile {
  id: string;
  user_id: string;
  full_name: string;
  email: string;
  employee_id: string;
  department: string;
  designation: string;
  is_on_leave: boolean;
  leave_date?: string | null;
  max_daily_periods: number;
  subjects_qualified: string[];
}

interface FacultyCourseBlock {
  id: string;
  code: string;
  title: string;
  semester: number;
  section: string;
  credits: number;
  color_theme: string;
  student_count: number;
  avg_attendance_pct: number;
  avg_completion_pct: number;
  at_risk_count: number;
}

interface RosterStudent {
  student_id: string;
  usn: string;
  full_name: string;
  preferred_language: string;
  attendance_pct: number;
  internal_score: number;
  completion_pct: number;
  risk_level: RiskLevel;
  latest_behavior?: { sentiment: string; category: string; note: string } | null;
}

interface ClassDetailPayload {
  course: { id: string; code: string; title: string; semester: number; section: string };
  roster: RosterStudent[];
  materials: Array<{ id: string; title: string; material_type: string; module_name: string; created_at: string }>;
  assignments: Array<{
    id: string;
    title: string;
    due_date: string;
    max_marks: number;
    submitted_count: number;
    total_students: number;
  }>;
  submissions: Array<{
    id: string;
    assignment_title: string;
    student_name: string;
    usn: string;
    status: string;
    score: number | null;
    max_marks: number;
  }>;
  behavior_logs: Array<{
    id: string;
    student_name: string;
    usn: string;
    sentiment: string;
    category: string;
    note: string;
    created_at: string;
  }>;
}

function FacultyPortalContent() {
  const { logout } = useAuth();
  const router = useRouter();

  const [faculty, setFaculty] = useState<FacultyProfile | null>(null);
  const [courses, setCourses] = useState<FacultyCourseBlock[]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState<string | null>(null);
  const [classDetail, setClassDetail] = useState<ClassDetailPayload | null>(null);
  const [facultyApprovals, setFacultyApprovals] = useState<AgentApprovalItem[]>([]);
  const [activeView, setActiveView] = useState<"classes" | "approvals">("classes");
  const [loading, setLoading] = useState(true);
  const [bannerMsg, setBannerMsg] = useState<string | null>(null);

  // Attendance draft state
  const [attDraft, setAttDraft] = useState<Record<string, "PRESENT" | "ABSENT" | "LATE">>({});
  const [attDate, setAttDate] = useState<string>(() => new Date().toISOString().slice(0, 10));
  const [savingAtt, setSavingAtt] = useState(false);

  // Behavior Modal state
  const [behaviorTarget, setBehaviorTarget] = useState<RosterStudent | null>(null);
  const [behaviorSentiment, setBehaviorSentiment] = useState<"POSITIVE" | "NEUTRAL" | "CONCERN">("CONCERN");
  const [behaviorCategory, setBehaviorCategory] = useState("Attendance & Engagement");
  const [behaviorNote, setBehaviorNote] = useState("");

  // Post Note / Assignment Modal state
  const [showPostModal, setShowPostModal] = useState(false);
  const [postMode, setPostMode] = useState<"ASSIGNMENT" | "MATERIAL">("ASSIGNMENT");
  const [postTitle, setPostTitle] = useState("");
  const [postBody, setPostBody] = useState("");
  const [postDueHours, setPostDueHours] = useState(36);
  const [postMaxMarks, setPostMaxMarks] = useState(50);
  const [postMatType, setPostMatType] = useState<"NOTE" | "ACTIVITY" | "VIDEO" | "SLIDES">("NOTE");

  // Grade inline state
  const [gradeInputs, setGradeInputs] = useState<Record<string, string>>({});

  // Approval editable drafts
  const [draftEdits, setDraftEdits] = useState<Record<string, { en: string; local: string }>>({});

  const loadDashboard = useCallback(async () => {
    const [dash, appr] = await Promise.all([
      apiRequest<{
        faculty: FacultyProfile;
        courses: FacultyCourseBlock[];
      }>("/api/v1/faculty/dashboard"),
      apiRequest<{ approvals: AgentApprovalItem[] }>("/api/v1/faculty/approvals"),
    ]);
    setFaculty(dash.faculty);
    setCourses(dash.courses);
    setFacultyApprovals(appr.approvals);

    const edits: Record<string, { en: string; local: string }> = {};
    for (const a of appr.approvals) {
      edits[a.id] = { en: a.draft_message_en, local: a.draft_message_local };
    }
    setDraftEdits(edits);

    const targetId = selectedCourseId || dash.courses[0]?.id || null;
    if (targetId) {
      setSelectedCourseId(targetId);
    }
    setLoading(false);
  }, [selectedCourseId]);

  const loadClassDetail = useCallback(async (courseId: string) => {
    const detail = await apiRequest<ClassDetailPayload>(`/api/v1/faculty/classes/${courseId}`);
    setClassDetail(detail);
    const initialAtt: Record<string, "PRESENT" | "ABSENT" | "LATE"> = {};
    for (const st of detail.roster) {
      initialAtt[st.student_id] = "PRESENT";
    }
    setAttDraft(initialAtt);
  }, []);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  useEffect(() => {
    if (selectedCourseId) {
      void loadClassDetail(selectedCourseId);
    }
  }, [selectedCourseId, loadClassDetail]);

  const handleToggleLeave = async () => {
    if (!faculty) return;
    const nextLeave = !faculty.is_on_leave;
    const res = await apiRequest<{
      faculty: FacultyProfile;
      substitution_agent?: { plans?: Array<{ substitutions?: unknown[]; staged_approval?: { id: string } | null }> };
    }>("/api/v1/faculty/leave-status", {
      method: "POST",
      body: JSON.stringify({
        is_on_leave: nextLeave,
        day_of_week: "FRIDAY",
      }),
    });
    setFaculty(res.faculty);
    if (nextLeave) {
      const stagedCount = res.substitution_agent?.plans?.filter((p) => p.staged_approval).length || 0;
      setBannerMsg(
        stagedCount > 0
          ? "Leave activated! Smart Substitution Agent scanned your schedule and staged a conflict-free substitution plan in Admin HITL Queue."
          : "Marked On Leave for today."
      );
    } else {
      setBannerMsg("Leave status cleared — marked Available.");
    }
  };

  const handleSaveAttendance = async () => {
    if (!selectedCourseId || !classDetail) return;
    setSavingAtt(true);
    try {
      const records = classDetail.roster.map((st) => ({
        student_id: st.student_id,
        status: attDraft[st.student_id] || "PRESENT",
      }));
      const res = await apiRequest<{
        updated_count: number;
        triggered_interventions: unknown[];
      }>("/api/v1/faculty/attendance", {
        method: "POST",
        body: JSON.stringify({
          course_id: selectedCourseId,
          date: attDate,
          period_number: 2,
          records,
        }),
      });
      setBannerMsg(
        `Saved attendance for ${res.updated_count} student(s). ${
          res.triggered_interventions.length > 0
            ? `Early Intervention Agent staged ${res.triggered_interventions.length} HITL alert(s) for <75% / streak risk!`
            : "All attendance metrics updated."
        }`
      );
      await loadDashboard();
      await loadClassDetail(selectedCourseId);
    } finally {
      setSavingAtt(false);
    }
  };

  const handleSubmitBehavior = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!behaviorTarget || !selectedCourseId) return;
    const res = await apiRequest<{
      intervention_agent?: { staged_approval?: { id: string } | null } | null;
    }>("/api/v1/faculty/behavior", {
      method: "POST",
      body: JSON.stringify({
        student_id: behaviorTarget.student_id,
        course_id: selectedCourseId,
        sentiment: behaviorSentiment,
        category: behaviorCategory,
        note: behaviorNote,
      }),
    });
    setBehaviorTarget(null);
    setBehaviorNote("");
    setBannerMsg(
      res.intervention_agent?.staged_approval
        ? `Logged CONCERN remark for ${behaviorTarget.full_name}. Intervention Agent staged a bilingual parent outreach draft for review!`
        : `Logged ${behaviorSentiment} behavior note for ${behaviorTarget.full_name}.`
    );
    await loadDashboard();
    await loadClassDetail(selectedCourseId);
  };

  const handlePostContent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCourseId) return;
    if (postMode === "MATERIAL") {
      await apiRequest(`/api/v1/faculty/courses/${selectedCourseId}/materials`, {
        method: "POST",
        body: JSON.stringify({
          title: postTitle,
          material_type: postMatType,
          content_summary: postBody,
          module_name: "Module 4",
        }),
      });
      setBannerMsg("Study material posted and synced to enrolled student feeds & notifications.");
    } else {
      const dueIso = new Date(Date.now() + postDueHours * 3600 * 1000).toISOString();
      const res = await apiRequest<{
        enrolled_students_synced: number;
        academic_sync_agent: { deadline_sweep: { flagged_below_50pct_count: number } };
      }>(`/api/v1/faculty/courses/${selectedCourseId}/assignments`, {
        method: "POST",
        body: JSON.stringify({
          title: postTitle,
          description: postBody,
          due_date: dueIso,
          max_marks: postMaxMarks,
        }),
      });
      setBannerMsg(
        `Assignment posted! Synced calendar events & initialized ${res.enrolled_students_synced} student submissions. 48h sweep flagged ${res.academic_sync_agent.deadline_sweep.flagged_below_50pct_count} urgent item(s).`
      );
    }
    setShowPostModal(false);
    setPostTitle("");
    setPostBody("");
    await loadDashboard();
    await loadClassDetail(selectedCourseId);
  };

  const handleGrade = async (submissionId: string) => {
    const val = Number(gradeInputs[submissionId]);
    if (Number.isNaN(val)) return;
    const res = await apiRequest<{
      intervention_agent?: { staged_approval?: unknown } | null;
    }>(`/api/v1/faculty/submissions/${submissionId}/grade`, {
      method: "POST",
      body: JSON.stringify({ score: val, feedback: "Evaluated by course faculty." }),
    });
    setBannerMsg(
      res.intervention_agent?.staged_approval
        ? "Score saved. Low score triggered Early Intervention Agent — draft staged in AI Intervention Drafts."
        : "Submission graded and student internal score updated."
    );
    if (selectedCourseId) await loadClassDetail(selectedCourseId);
    await loadDashboard();
  };

  const handleDecision = async (approvalId: string, action: "approve" | "reject") => {
    const edits = draftEdits[approvalId];
    await apiRequest(`/api/v1/approvals/${approvalId}/${action}`, {
      method: "POST",
      body: JSON.stringify({
        draft_message_en: edits?.en,
        draft_message_local: edits?.local,
        review_note: action === "approve" ? "Approved by Faculty Advisor" : "Dismissed by Faculty",
      }),
    });
    setBannerMsg(
      action === "approve"
        ? "Intervention approved & parent magic link generated!"
        : "Intervention draft rejected."
    );
    await loadDashboard();
  };

  if (loading || !faculty) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="h-9 w-9 rounded-full border-2 border-indigo-600 border-t-transparent animate-spin" />
      </div>
    );
  }

  const pendingFacApprovals = facultyApprovals.filter((a) => a.status === "PENDING_APPROVAL");

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Top Navbar */}
      <header className="bg-slate-900 text-white px-5 md:px-8 py-4 flex flex-wrap items-center justify-between gap-4 border-b border-slate-800">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-emerald-500 text-slate-950 flex items-center justify-center font-bold">
            <GraduationCap className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-base font-bold">{faculty.full_name}</h1>
            <p className="text-xs text-slate-400">
              {faculty.employee_id} • {faculty.designation} • {faculty.department}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex rounded-xl bg-slate-800 p-1">
            <button
              type="button"
              onClick={() => setActiveView("classes")}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition ${
                activeView === "classes" ? "bg-indigo-600 text-white" : "text-slate-300"
              }`}
            >
              Assigned Classes
            </button>
            <button
              type="button"
              onClick={() => setActiveView("approvals")}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition flex items-center gap-1.5 ${
                activeView === "approvals" ? "bg-indigo-600 text-white" : "text-slate-300"
              }`}
            >
              AI Intervention Drafts
              {pendingFacApprovals.length > 0 && (
                <span className="px-1.5 py-0.2 rounded-full bg-amber-400 text-slate-950 text-[10px] font-extrabold">
                  {pendingFacApprovals.length}
                </span>
              )}
            </button>
          </div>

          {/* Quick Leave Toggle */}
          <button
            type="button"
            onClick={() => void handleToggleLeave()}
            className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold border transition ${
              faculty.is_on_leave
                ? "bg-amber-500 text-slate-950 border-amber-400"
                : "bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700"
            }`}
          >
            <CalendarOff className="w-4 h-4" />
            {faculty.is_on_leave ? "On Leave Today (Substitution Triggered)" : "Mark Absent / On Leave Today"}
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
        {bannerMsg && (
          <div className="rounded-2xl bg-indigo-950 text-white px-5 py-3.5 text-xs md:text-sm font-medium flex items-center justify-between gap-4 shadow-md">
            <span className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-300 shrink-0" />
              {bannerMsg}
            </span>
            <button type="button" onClick={() => setBannerMsg(null)} className="text-indigo-200 hover:text-white text-xs">
              Dismiss
            </button>
          </div>
        )}

        {activeView === "classes" && (
          <>
            {/* Assigned Classes Block Interface */}
            <section>
              <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500 mb-3">
                Assigned Class Blocks ({courses.length})
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {courses.map((c) => {
                  const isSelected = c.id === selectedCourseId;
                  return (
                    <div
                      key={c.id}
                      onClick={() => setSelectedCourseId(c.id)}
                      className={`cursor-pointer rounded-2xl border p-5 transition bg-white shadow-sm ${
                        isSelected
                          ? "border-indigo-600 ring-2 ring-indigo-200"
                          : "border-slate-200 hover:border-indigo-300"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700">
                          {c.code} • Sem {c.semester}{c.section}
                        </span>
                        {c.at_risk_count > 0 && (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-rose-50 text-rose-700">
                            <AlertTriangle className="w-3 h-3" /> {c.at_risk_count} At-Risk
                          </span>
                        )}
                      </div>
                      <h3 className="text-base font-bold text-slate-900 mt-3">{c.title}</h3>
                      <div className="mt-4 grid grid-cols-3 gap-2 pt-3 border-t border-slate-100 text-xs">
                        <div>
                          <p className="text-slate-400">Students</p>
                          <p className="font-bold text-slate-900">{c.student_count}</p>
                        </div>
                        <div>
                          <p className="text-slate-400">Avg Att</p>
                          <p className="font-bold text-slate-900">{c.avg_attendance_pct ?? 0}%</p>
                        </div>
                        <div>
                          <p className="text-slate-400">Progress</p>
                          <p className="font-bold text-slate-900">{c.avg_completion_pct ?? 0}%</p>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Class Drill-Down Dashboard */}
            {classDetail && (
              <section className="space-y-6">
                <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div>
                    <span className="text-xs font-bold text-indigo-600 uppercase">
                      Class Drill-Down • {classDetail.course.code}
                    </span>
                    <h2 className="text-xl font-bold text-slate-900">{classDetail.course.title}</h2>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5">
                    <input
                      type="date"
                      value={attDate}
                      onChange={(e) => setAttDate(e.target.value)}
                      className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700"
                    />
                    <button
                      type="button"
                      disabled={savingAtt}
                      onClick={() => void handleSaveAttendance()}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition disabled:opacity-60"
                    >
                      <ClipboardCheck className="w-4 h-4" />
                      {savingAtt ? "Saving..." : "Submit Daily Attendance"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowPostModal(true)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition"
                    >
                      <FilePlus2 className="w-4 h-4" />
                      Post Note / Assignment
                    </button>
                  </div>
                </div>

                {/* Student Roster Table */}
                <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm overflow-x-auto">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                      <Users className="w-4 h-4 text-indigo-600" />
                      Student Roster &amp; Early Risk Telemetry
                    </h3>
                    <span className="text-xs text-slate-500">
                      Marking attendance &lt;75% or logging CONCERN automatically triggers Intervention Agent
                    </span>
                  </div>

                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-200 text-slate-500 uppercase tracking-wider text-[11px]">
                      <tr>
                        <th className="py-3 pr-4">Student Name &amp; USN</th>
                        <th className="py-3 pr-4">Attendance %</th>
                        <th className="py-3 pr-4">Internal Score</th>
                        <th className="py-3 pr-4">AI Risk Status</th>
                        <th className="py-3 pr-4">Today&apos;s Attendance</th>
                        <th className="py-3">Behavior / Activity</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {classDetail.roster.map((st) => (
                        <tr key={st.student_id} className="hover:bg-slate-50/70">
                          <td className="py-3.5 pr-4">
                            <p className="font-bold text-slate-900 text-sm">{st.full_name}</p>
                            <p className="text-[11px] font-mono text-slate-500">
                              {st.usn} • Pref Lang: {st.preferred_language.toUpperCase()}
                            </p>
                          </td>
                          <td className="py-3.5 pr-4">
                            <span
                              className={`font-extrabold text-sm ${
                                st.attendance_pct < 75 ? "text-rose-600" : "text-emerald-600"
                              }`}
                            >
                              {st.attendance_pct}%
                            </span>
                          </td>
                          <td className="py-3.5 pr-4 font-bold text-slate-800">{st.internal_score}%</td>
                          <td className="py-3.5 pr-4">
                            <span
                              className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold ${
                                st.risk_level === "HIGH" || st.risk_level === "CRITICAL"
                                  ? "bg-rose-100 text-rose-800"
                                  : st.risk_level === "MEDIUM" || st.risk_level === "MODERATE"
                                  ? "bg-amber-100 text-amber-800"
                                  : "bg-emerald-100 text-emerald-800"
                              }`}
                            >
                              {st.risk_level}
                            </span>
                          </td>
                          <td className="py-3.5 pr-4">
                            <div className="inline-flex rounded-lg border border-slate-200 overflow-hidden">
                              {(["PRESENT", "ABSENT", "LATE"] as const).map((status) => (
                                <button
                                  key={status}
                                  type="button"
                                  onClick={() =>
                                    setAttDraft((prev) => ({ ...prev, [st.student_id]: status }))
                                  }
                                  className={`px-2.5 py-1 text-[10px] font-bold transition ${
                                    attDraft[st.student_id] === status
                                      ? status === "PRESENT"
                                        ? "bg-emerald-600 text-white"
                                        : status === "ABSENT"
                                        ? "bg-rose-600 text-white"
                                        : "bg-amber-500 text-white"
                                      : "bg-white text-slate-600 hover:bg-slate-100"
                                  }`}
                                >
                                  {status[0]}
                                </button>
                              ))}
                            </div>
                          </td>
                          <td className="py-3.5">
                            <button
                              type="button"
                              onClick={() => {
                                setBehaviorTarget(st);
                                setBehaviorSentiment("CONCERN");
                              }}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-semibold text-xs transition"
                            >
                              <MessageSquarePlus className="w-3.5 h-3.5" />
                              + Log Behavior / Activity Note
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Submissions Grading & Course Materials Grid */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                  <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
                    <h3 className="text-sm font-bold text-slate-900 mb-3">
                      Assignment Submissions &amp; Grading
                    </h3>
                    <div className="space-y-2.5 max-h-80 overflow-y-auto">
                      {classDetail.submissions.map((sub) => (
                        <div
                          key={sub.id}
                          className="rounded-xl border border-slate-200 p-3 flex flex-wrap items-center justify-between gap-2 text-xs"
                        >
                          <div>
                            <p className="font-bold text-slate-900">
                              {sub.student_name} ({sub.usn})
                            </p>
                            <p className="text-slate-600">{sub.assignment_title}</p>
                            <span className="inline-block mt-1 px-2 py-0.5 rounded bg-slate-100 text-[10px] font-semibold">
                              {sub.status}
                              {sub.score !== null ? ` • Score: ${sub.score}/${sub.max_marks}` : ""}
                            </span>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <input
                              type="number"
                              min={0}
                              max={sub.max_marks}
                              placeholder={`/${sub.max_marks}`}
                              value={gradeInputs[sub.id] ?? ""}
                              onChange={(e) =>
                                setGradeInputs((prev) => ({ ...prev, [sub.id]: e.target.value }))
                              }
                              className="w-16 rounded-lg border border-slate-200 px-2 py-1 text-xs"
                            />
                            <button
                              type="button"
                              onClick={() => void handleGrade(sub.id)}
                              className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-indigo-600 text-white font-semibold"
                            >
                              Grade
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
                    <h3 className="text-sm font-bold text-slate-900 mb-3 flex items-center gap-2">
                      <BookOpen className="w-4 h-4 text-indigo-600" />
                      Recent Course Materials &amp; Behavior Logs
                    </h3>
                    <div className="space-y-2.5 max-h-80 overflow-y-auto">
                      {classDetail.materials.map((m) => (
                        <div key={m.id} className="rounded-xl border border-slate-200 p-3 text-xs">
                          <span className="font-bold text-indigo-600">
                            {m.material_type} • {m.module_name}
                          </span>
                          <p className="font-semibold text-slate-900 mt-0.5">{m.title}</p>
                        </div>
                      ))}
                      {classDetail.behavior_logs.map((b) => (
                        <div key={b.id} className="rounded-xl border border-slate-200 p-3 text-xs bg-slate-50">
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-slate-900">{b.student_name}</span>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                                b.sentiment === "CONCERN"
                                  ? "bg-rose-100 text-rose-700"
                                  : b.sentiment === "POSITIVE"
                                  ? "bg-emerald-100 text-emerald-700"
                                  : "bg-slate-200 text-slate-700"
                              }`}
                            >
                              {b.sentiment}
                            </span>
                          </div>
                          <p className="text-slate-600 mt-1">{b.note}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </section>
            )}
          </>
        )}

        {/* Faculty AI Intervention Drafts */}
        {activeView === "approvals" && (
          <section className="space-y-4">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Bot className="w-5 h-5 text-indigo-600" />
              AI-Generated Intervention Drafts Assigned to You ({facultyApprovals.length})
            </h2>
            {facultyApprovals.length === 0 ? (
              <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
                No faculty-assigned AI intervention drafts yet. Log a CONCERN behavior note or low grade to trigger one!
              </div>
            ) : (
              facultyApprovals.map((item) => (
                <div key={item.id} className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="text-[11px] font-bold uppercase px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700">
                        {item.category} • Confidence {(item.confidence_score * 100).toFixed(0)}%
                      </span>
                      <h3 className="text-base font-bold text-slate-900 mt-1.5">{item.title}</h3>
                    </div>
                    <span
                      className={`px-3 py-1 rounded-full text-xs font-bold ${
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

                  <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 text-xs space-y-1">
                    <p className="font-bold text-slate-700">AI Reasoning Trace:</p>
                    {item.reasoning_trace.map((step, i) => (
                      <p key={i} className="text-slate-600">
                        {i + 1}. {step}
                      </p>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">English Draft</label>
                      <textarea
                        rows={3}
                        disabled={item.status !== "PENDING_APPROVAL"}
                        value={draftEdits[item.id]?.en ?? item.draft_message_en}
                        onChange={(e) =>
                          setDraftEdits((prev) => ({
                            ...prev,
                            [item.id]: { en: e.target.value, local: prev[item.id]?.local ?? item.draft_message_local },
                          }))
                        }
                        className="w-full rounded-xl border border-slate-200 p-3 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        Localized Draft ({item.target_language.toUpperCase()})
                      </label>
                      <textarea
                        rows={3}
                        disabled={item.status !== "PENDING_APPROVAL"}
                        value={draftEdits[item.id]?.local ?? item.draft_message_local}
                        onChange={(e) =>
                          setDraftEdits((prev) => ({
                            ...prev,
                            [item.id]: { en: prev[item.id]?.en ?? item.draft_message_en, local: e.target.value },
                          }))
                        }
                        className="w-full rounded-xl border border-slate-200 p-3 text-xs"
                      />
                    </div>
                  </div>

                  {item.status === "PENDING_APPROVAL" && (
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => void handleDecision(item.id, "approve")}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        Approve &amp; Send
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDecision(item.id, "reject")}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold"
                      >
                        <XCircle className="w-4 h-4" />
                        Reject
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
          </section>
        )}
      </main>

      {/* Modal: Log Behavior / Activity Note */}
      {behaviorTarget && (
        <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmitBehavior}
            className="bg-white rounded-3xl max-w-md w-full p-6 space-y-4 shadow-2xl"
          >
            <h3 className="text-lg font-bold text-slate-900">
              Log Behavior / Activity Note — {behaviorTarget.full_name}
            </h3>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Sentiment</label>
              <div className="grid grid-cols-3 gap-2">
                {(["POSITIVE", "NEUTRAL", "CONCERN"] as const).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setBehaviorSentiment(s)}
                    className={`py-2 rounded-xl text-xs font-bold border ${
                      behaviorSentiment === s
                        ? s === "CONCERN"
                          ? "bg-rose-600 text-white border-rose-600"
                          : s === "POSITIVE"
                          ? "bg-emerald-600 text-white border-emerald-600"
                          : "bg-slate-800 text-white border-slate-800"
                        : "bg-white text-slate-700 border-slate-200"
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
              <input
                type="text"
                required
                value={behaviorCategory}
                onChange={(e) => setBehaviorCategory(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Faculty Remark</label>
              <textarea
                rows={3}
                required
                value={behaviorNote}
                onChange={(e) => setBehaviorNote(e.target.value)}
                placeholder="Describe observation, lab participation, or intervention reason..."
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setBehaviorTarget(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold"
              >
                Save Behavior Note
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Post Note / Assignment */}
      {showPostModal && (
        <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <form
            onSubmit={handlePostContent}
            className="bg-white rounded-3xl max-w-lg w-full p-6 space-y-4 shadow-2xl"
          >
            <h3 className="text-lg font-bold text-slate-900">Post to Student Course Feed &amp; Calendar</h3>
            <div className="grid grid-cols-2 gap-2 bg-slate-100 p-1 rounded-xl">
              <button
                type="button"
                onClick={() => setPostMode("ASSIGNMENT")}
                className={`py-2 rounded-lg text-xs font-bold ${
                  postMode === "ASSIGNMENT" ? "bg-white text-indigo-700 shadow-sm" : "text-slate-600"
                }`}
              >
                Assignment (Auto-Syncs Calendar)
              </button>
              <button
                type="button"
                onClick={() => setPostMode("MATERIAL")}
                className={`py-2 rounded-lg text-xs font-bold ${
                  postMode === "MATERIAL" ? "bg-white text-indigo-700 shadow-sm" : "text-slate-600"
                }`}
              >
                Study Note / Activity
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Title</label>
              <input
                type="text"
                required
                value={postTitle}
                onChange={(e) => setPostTitle(e.target.value)}
                placeholder={postMode === "ASSIGNMENT" ? "e.g., BGP Path Selection Lab" : "e.g., Module 4 Socket Notes"}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Description / Summary</label>
              <textarea
                rows={3}
                required
                value={postBody}
                onChange={(e) => setPostBody(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
              />
            </div>

            {postMode === "ASSIGNMENT" ? (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Due In (Hours)</label>
                  <input
                    type="number"
                    min={1}
                    value={postDueHours}
                    onChange={(e) => setPostDueHours(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Max Marks</label>
                  <input
                    type="number"
                    min={10}
                    value={postMaxMarks}
                    onChange={(e) => setPostMaxMarks(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                  />
                </div>
              </div>
            ) : (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Material Type</label>
                <select
                  value={postMatType}
                  onChange={(e) => setPostMatType(e.target.value as "NOTE" | "ACTIVITY" | "VIDEO" | "SLIDES")}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs"
                >
                  <option value="NOTE">NOTE</option>
                  <option value="ACTIVITY">ACTIVITY</option>
                  <option value="SLIDES">SLIDES</option>
                  <option value="VIDEO">VIDEO</option>
                </select>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowPostModal(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold"
              >
                Publish &amp; Sync
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

export default function FacultyPortalPage() {
  return (
    <RoleGuard allowedRole="FACULTY">
      <FacultyPortalContent />
    </RoleGuard>
  );
}
