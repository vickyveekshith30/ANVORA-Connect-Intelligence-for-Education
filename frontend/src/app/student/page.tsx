"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Award,
  Bell,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  Clock,
  FileText,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  PlayCircle,
  QrCode,
  Radio,
  Search,
  Sparkles,
  UserCheck,
  AlertCircle,
  Upload,
  ArrowRight,
  RefreshCw,
} from "lucide-react";
import { RoleGuard } from "@/components/RoleGuard";
import { StudentCalendar } from "@/components/student/StudentCalendar";
import { apiRequest, getStoredUsn, saveStoredUsn } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import type {
  CalendarEvent,
  StudentCourseDetail,
  StudentDashboardPayload,
  StudentNotification,
  TimetableSlot,
} from "@/lib/types";

type StudentTab = "dashboard" | "courses" | "calendar" | "grades" | "attendance" | "timetable";

const DAYS = ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY"];
const VALID_TABS: StudentTab[] = ["dashboard", "courses", "calendar", "grades", "attendance", "timetable"];

function formatCountdown(isoDate: string): string {
  const diffMs = new Date(isoDate).getTime() - Date.now();
  if (diffMs <= 0) return "Happening now";
  const mins = Math.floor(diffMs / 60000);
  const hrs = Math.floor(mins / 60);
  const days = Math.floor(hrs / 24);
  if (days > 0) return `in ${days}d ${hrs % 24}h`;
  if (hrs > 0) return `in ${hrs}h ${mins % 60}m`;
  return `in ${mins}m`;
}

function getGreeting(): string {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  return "Good evening";
}

const THEME_CLASSES: Record<string, { bar: string; badge: string; border: string }> = {
  indigo: {
    bar: "bg-indigo-600",
    badge: "bg-indigo-50 text-indigo-700 border-indigo-200",
    border: "border-t-4 border-t-indigo-600",
  },
  amber: {
    bar: "bg-amber-500",
    badge: "bg-amber-50 text-amber-700 border-amber-200",
    border: "border-t-4 border-t-amber-500",
  },
  emerald: {
    bar: "bg-emerald-600",
    badge: "bg-emerald-50 text-emerald-700 border-emerald-200",
    border: "border-t-4 border-t-emerald-600",
  },
};

function StudentPortalContent() {
  const { user, demoLogin, logout } = useAuth();
  const router = useRouter();
  const searchParams = useSearchParams();

  const urlUsn = searchParams.get("usn")?.trim().toUpperCase() || null;
  const urlTab = searchParams.get("tab") as StudentTab | null;
  const urlCourse = searchParams.get("course");

  const [activeTab, setActiveTab] = useState<StudentTab>(() =>
    urlTab && VALID_TABS.includes(urlTab) ? urlTab : "dashboard"
  );
  const [calendarFilter, setCalendarFilter] = useState<string>("ALL");
  const [selectedCourseId, setSelectedCourseId] = useState<string | null>(urlCourse);
  const [selectedDay, setSelectedDay] = useState<string>("FRIDAY");
  const [searchQuery, setSearchQuery] = useState("");
  const [showNotifications, setShowNotifications] = useState(false);

  const [dashboard, setDashboard] = useState<StudentDashboardPayload | null>(null);
  const [coursesDetail, setCoursesDetail] = useState<StudentCourseDetail[]>([]);
  const [calendarEvents, setCalendarEvents] = useState<CalendarEvent[]>([]);
  const [timetable, setTimetable] = useState<TimetableSlot[]>([]);
  const [gradesAtt, setGradesAtt] = useState<{
    enrollments: Array<Record<string, unknown>>;
    submissions: Array<Record<string, unknown>>;
    attendance_records: Array<Record<string, unknown>>;
  } | null>(null);
  const [notifications, setNotifications] = useState<StudentNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [submittingAssignId, setSubmittingAssignId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const attemptedSwitchRef = useRef<string | null>(null);

  const loadAll = useCallback(async () => {
    try {
      const [dashRes, coursesRes, calRes, ttRes, gaRes, notifRes] = await Promise.all([
        apiRequest<StudentDashboardPayload>("/api/v1/student/dashboard"),
        apiRequest<{ courses: StudentCourseDetail[] }>("/api/v1/student/courses"),
        apiRequest<{ events: CalendarEvent[] }>("/api/v1/student/calendar"),
        apiRequest<{ slots: TimetableSlot[] }>("/api/v1/student/timetable"),
        apiRequest<{
          enrollments: Array<Record<string, unknown>>;
          submissions: Array<Record<string, unknown>>;
          attendance_records: Array<Record<string, unknown>>;
        }>("/api/v1/student/grades-attendance"),
        apiRequest<{ notifications: StudentNotification[] }>("/api/v1/student/notifications"),
      ]);
      setDashboard(dashRes);
      setCoursesDetail(coursesRes.courses);
      setCalendarEvents(calRes.events);
      setTimetable(ttRes.slots);
      setGradesAtt(gaRes);
      setNotifications(notifRes.notifications);
      if (dashRes.student?.usn) {
        saveStoredUsn(dashRes.student.usn);
      }
      if (dashRes.today_day && DAYS.includes(dashRes.today_day)) {
        setSelectedDay(dashRes.today_day);
      }
      setSelectedCourseId((prev) => {
        if (prev && coursesRes.courses.some((c) => c.id === prev)) return prev;
        return coursesRes.courses[0]?.id ?? null;
      });
    } catch (err) {
      setToast(err instanceof Error ? err.message : "Failed to load student data");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (urlTab && VALID_TABS.includes(urlTab)) {
      setActiveTab(urlTab);
    }
    if (urlCourse) {
      setSelectedCourseId(urlCourse);
    }
  }, [urlTab, urlCourse]);

  useEffect(() => {
    let cancelled = false;

    const resolveAndLoad = async () => {
      const targetUsn =
        urlUsn ||
        getStoredUsn()?.trim().toUpperCase() ||
        user?.usn?.trim().toUpperCase() ||
        "4AL23CS001";

      if (
        user?.role === "STUDENT" &&
        user.usn?.toUpperCase() !== targetUsn &&
        attemptedSwitchRef.current !== targetUsn
      ) {
        attemptedSwitchRef.current = targetUsn;
        setLoading(true);
        try {
          const res = await demoLogin("STUDENT", undefined, targetUsn);
          if (!cancelled && res.usn) {
            saveStoredUsn(res.usn);
          }
        } catch {
          if (!cancelled) {
            setToast(`Student USN '${targetUsn}' not found — showing ${user.usn || "4AL23CS001"}.`);
          }
        }
      } else if (urlUsn) {
        saveStoredUsn(urlUsn);
      }

      if (!cancelled) {
        await loadAll();
      }
    };

    void resolveAndLoad();
    return () => {
      cancelled = true;
    };
  }, [urlUsn, user?.role, user?.usn, demoLogin, loadAll]);

  const handleOpenCourse = (courseId: string) => {
    setSelectedCourseId(courseId);
    setActiveTab("courses");
  };

  const handleSubmitAssignment = async (assignmentId: string) => {
    setSubmittingAssignId(assignmentId);
    try {
      await apiRequest(`/api/v1/student/assignments/${assignmentId}/submit`, {
        method: "POST",
        body: JSON.stringify({ notes: "Submitted via CampusPulse Student Workspace" }),
      });
      setToast("Assignment submitted! Course progress recalculated.");
      await loadAll();
    } catch (err) {
      setToast(err instanceof Error ? err.message : "Submission failed");
    } finally {
      setSubmittingAssignId(null);
    }
  };

  const handleMarkAllRead = async () => {
    await apiRequest("/api/v1/student/notifications/all/read", { method: "POST" });
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
  };

  const unreadCount = useMemo(() => notifications.filter((n) => !n.is_read).length, [notifications]);

  const filteredCourseDetails = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return coursesDetail;
    return coursesDetail.filter(
      (c) =>
        c.code.toLowerCase().includes(q) ||
        c.title.toLowerCase().includes(q) ||
        c.faculty_name.toLowerCase().includes(q) ||
        c.materials.some((m) => m.title.toLowerCase().includes(q)) ||
        c.assignments.some((a) => a.title.toLowerCase().includes(q))
    );
  }, [coursesDetail, searchQuery]);

  const selectedCourse = useMemo(() => {
    return (
      filteredCourseDetails.find((c) => c.id === selectedCourseId) ||
      filteredCourseDetails[0] ||
      coursesDetail[0] ||
      null
    );
  }, [filteredCourseDetails, coursesDetail, selectedCourseId]);

  const daySlots = useMemo(
    () => timetable.filter((s) => s.day_of_week === selectedDay),
    [timetable, selectedDay]
  );

  if (loading || !dashboard) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="flex flex-col items-center gap-3">
          <div className="h-9 w-9 rounded-full border-2 border-indigo-600 border-t-transparent animate-spin" />
          <p className="text-sm font-medium text-slate-600">Loading Student Workspace...</p>
        </div>
      </div>
    );
  }

  const { student, courses, up_next, active_live_class, summary } = dashboard;
  const initials = student.full_name
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const navItems: Array<{ id: StudentTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
    { id: "courses", label: "My Courses", icon: BookOpen },
    { id: "calendar", label: "Calendar", icon: CalendarDays },
    { id: "grades", label: "Grades", icon: Award },
    { id: "attendance", label: "Attendance", icon: UserCheck },
    { id: "timetable", label: "Timetable", icon: Clock },
  ];

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col lg:flex-row">
      {/* LEFT VERTICAL SIDEBAR: Student Credentials / Digital Student e-ID ONLY */}
      <aside className="w-full lg:w-1/4 lg:fixed lg:inset-y-0 lg:left-0 bg-slate-900 text-white flex flex-col justify-between p-5 overflow-y-auto z-30 border-r border-slate-800">
        <div className="space-y-5">
          {/* Brand Header */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="h-9 w-9 rounded-xl bg-indigo-500 flex items-center justify-center font-bold shadow-lg shadow-indigo-500/30">
                <GraduationCap className="w-5 h-5" />
              </div>
              <div>
                <p className="text-sm font-bold tracking-tight">CampusPulse AI</p>
                <p className="text-[11px] text-slate-400">Student Portal</p>
              </div>
            </div>
            <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">
              Active
            </span>
          </div>

          {/* Digital Student e-ID Badge Card */}
          <div className="rounded-2xl bg-gradient-to-br from-indigo-600 via-indigo-700 to-slate-800 p-4 border border-white/15 shadow-xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                {/* Student Profile Photo / Avatar */}
                <div className="relative">
                  <div className="h-14 w-14 rounded-2xl bg-white/15 border-2 border-white/40 flex items-center justify-center text-lg font-extrabold text-white shadow-inner">
                    {initials}
                  </div>
                  <span className="absolute -bottom-1 -right-1 h-4 w-4 rounded-full bg-emerald-400 border-2 border-indigo-700" />
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-widest text-indigo-200">
                    Digital Student e-ID
                  </span>
                  <h2 className="text-base font-bold leading-tight">{student.full_name}</h2>
                  <p className="text-xs font-mono text-indigo-100 mt-0.5">{student.usn}</p>
                </div>
              </div>
              <div className="p-1.5 rounded-lg bg-white/15 border border-white/20" title="Verified Campus e-ID">
                <QrCode className="w-6 h-6 text-white" />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-3 border-t border-white/15 text-[11px]">
              <div>
                <p className="text-indigo-200">Date of Birth</p>
                <p className="font-semibold text-white">{student.dob}</p>
              </div>
              <div>
                <p className="text-indigo-200">Semester / Section</p>
                <p className="font-semibold text-white">
                  Sem {student.semester} • Sec {student.section}
                </p>
              </div>
              <div>
                <p className="text-indigo-200">CGPA</p>
                <p className="font-bold text-white text-sm">{Number(student.gpa).toFixed(2)}</p>
              </div>
              <div>
                <p className="text-indigo-200">AI Risk Level</p>
                <span
                  className={`inline-block mt-0.5 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                    student.risk_level === "HIGH" || student.risk_level === "CRITICAL"
                      ? "bg-rose-500/30 text-rose-100 border border-rose-300/40"
                      : student.risk_level === "MEDIUM" || student.risk_level === "MODERATE"
                      ? "bg-amber-500/30 text-amber-100 border border-amber-300/40"
                      : "bg-emerald-500/30 text-emerald-100 border border-emerald-300/40"
                  }`}
                >
                  {student.risk_level}
                </span>
              </div>
              <div className="col-span-2">
                <p className="text-indigo-200">Department</p>
                <p className="font-semibold text-white">{student.department}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Footer: Overall Attendance Badge & Sign Out */}
        <div className="pt-5 mt-5 border-t border-slate-800 space-y-3">
          <div className="rounded-xl bg-slate-800/80 p-3 text-xs">
            <p className="text-slate-400">Overall Attendance</p>
            <div className="flex items-center justify-between mt-1">
              <span className="font-bold text-white text-sm">{summary.overall_attendance_pct}%</span>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                  summary.overall_attendance_pct < 75
                    ? "bg-amber-500/20 text-amber-300"
                    : "bg-emerald-500/20 text-emerald-300"
                }`}
              >
                {summary.overall_attendance_pct < 75 ? "Needs Focus" : "On Track"}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              logout();
              router.push("/login");
            }}
            className="w-full flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl bg-slate-800 hover:bg-rose-600/90 text-slate-200 hover:text-white text-xs font-semibold transition"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* MAIN CONTENT AREA (3/4 on desktop) */}
      <div className="w-full lg:ml-[25%] lg:w-3/4 flex flex-col min-h-screen">
        {/* TOP HORIZONTAL NAVIGATION BAR */}
        <header className="sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-slate-200 px-4 md:px-7 py-3 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            {/* Quick Search Bar */}
            <div className="relative flex-1 min-w-[200px] max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search courses, notes, assignments, or faculty..."
                className="w-full rounded-xl bg-slate-100 border border-transparent focus:border-indigo-300 focus:bg-white pl-10 pr-4 py-2 text-xs md:text-sm text-slate-900 focus:outline-none transition"
              />
            </div>

            {/* Right Quick Shortcuts, Live Class Indicator & Notification Bell */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setCalendarFilter("COLLEGE_EVENT");
                  setActiveTab("calendar");
                }}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition ${
                  activeTab === "calendar" && calendarFilter === "COLLEGE_EVENT"
                    ? "bg-indigo-50 text-indigo-700 border-indigo-200"
                    : "bg-slate-50 text-slate-600 border-slate-200 hover:text-slate-900"
                }`}
              >
                College Events
              </button>

              {/* Live Class Status Indicator */}
              <button
                type="button"
                onClick={() => {
                  setCalendarFilter("LIVE_CLASS");
                  setActiveTab("calendar");
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition ${
                  active_live_class
                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                    : "bg-slate-100 text-slate-600 border-slate-200"
                }`}
              >
                <Radio className={`w-3.5 h-3.5 ${active_live_class ? "animate-pulse text-emerald-600" : ""}`} />
                {active_live_class ? "Live Class Soon" : `${summary.upcoming_live_classes} Live Sessions`}
              </button>

              {/* Notification Bell */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowNotifications((v) => !v)}
                  className="relative p-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700"
                  aria-label="Notifications"
                >
                  <Bell className="w-4 h-4" />
                  {unreadCount > 0 && (
                    <span className="absolute -top-1 -right-1 h-4 min-w-[16px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center">
                      {unreadCount}
                    </span>
                  )}
                </button>

                {showNotifications && (
                  <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-2xl shadow-xl border border-slate-200 p-4 z-50">
                    <div className="flex items-center justify-between pb-2.5 border-b border-slate-100">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                        Notifications ({unreadCount} unread)
                      </h3>
                      <button
                        type="button"
                        onClick={handleMarkAllRead}
                        className="text-xs font-semibold text-indigo-600 hover:text-indigo-700"
                      >
                        Mark all read
                      </button>
                    </div>
                    <div className="mt-2 space-y-2 max-h-72 overflow-y-auto">
                      {notifications.length === 0 ? (
                        <p className="text-xs text-slate-500 py-4 text-center">No notifications yet.</p>
                      ) : (
                        notifications.map((n) => (
                          <div
                            key={n.id}
                            className={`p-2.5 rounded-xl border text-xs ${
                              n.is_read ? "bg-white border-slate-100 text-slate-600" : "bg-indigo-50/70 border-indigo-200 text-slate-900"
                            }`}
                          >
                            <p className="font-bold">{n.title}</p>
                            <p className="mt-0.5 text-[11px] opacity-85">{n.message}</p>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => void loadAll()}
                className="p-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600"
                title="Refresh Workspace"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Primary Top Horizontal Navigation Tabs (Dashboard + My Courses + Calendar + Grades + Attendance + Timetable) */}
          <nav
            aria-label="Student portal navigation"
            className="flex items-center gap-1.5 overflow-x-auto bg-slate-100 p-1 rounded-xl"
          >
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive =
                activeTab === item.id && !(item.id === "calendar" && calendarFilter === "COLLEGE_EVENT");
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    if (item.id === "calendar") setCalendarFilter("ALL");
                    setActiveTab(item.id);
                  }}
                  className={`shrink-0 inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition ${
                    isActive
                      ? "bg-white text-indigo-700 shadow-sm"
                      : "text-slate-600 hover:text-slate-900 hover:bg-white/60"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{item.label}</span>
                  {item.id === "courses" && (
                    <span
                      className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold ${
                        isActive ? "bg-indigo-100 text-indigo-700" : "bg-slate-200 text-slate-700"
                      }`}
                    >
                      {courses.length}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </header>

        {toast && (
          <div className="mx-4 md:mx-7 mt-4 rounded-xl bg-indigo-900 text-white px-4 py-2.5 text-xs font-medium flex items-center justify-between shadow-md">
            <span>{toast}</span>
            <button type="button" onClick={() => setToast(null)} className="text-indigo-200 hover:text-white ml-4">
              Dismiss
            </button>
          </div>
        )}

        {/* MAIN WORKSPACE BODY */}
        <main className="flex-1 p-4 md:p-7 space-y-6">
          {/* ===================== TAB 1: DASHBOARD ===================== */}
          {activeTab === "dashboard" && (
            <>
              {/* 1. Welcome & "Up Next" Banner */}
              <section className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
                <div className="xl:col-span-7 rounded-3xl bg-gradient-to-br from-indigo-700 via-indigo-600 to-blue-700 text-white p-6 md:p-7 shadow-lg flex flex-col justify-between">
                  <div>
                    <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-xs font-semibold mb-3">
                      <Sparkles className="w-3.5 h-3.5" />
                      CSE Sem {student.semester} • Section {student.section} • {student.usn}
                    </div>
                    <h1 className="text-2xl md:text-3xl font-bold tracking-tight">
                      {getGreeting()}, {student.full_name}
                    </h1>
                    <p className="mt-2 text-sm text-indigo-100 leading-relaxed max-w-xl">
                      You have{" "}
                      <span className="font-bold text-white">{summary.pending_deadlines_week} pending deadline(s)</span>{" "}
                      this week and{" "}
                      <span className="font-bold text-white">{summary.upcoming_live_classes} upcoming live session(s)</span>.
                      Stay ahead by reviewing today&apos;s timetable and lab submissions.
                    </p>
                  </div>

                  <div className="mt-5 flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setActiveTab("courses")}
                      className="px-4 py-2 rounded-xl bg-white text-indigo-700 text-xs font-bold hover:bg-indigo-50 transition"
                    >
                      View Course Feeds
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab("timetable")}
                      className="px-4 py-2 rounded-xl bg-white/15 text-white text-xs font-semibold hover:bg-white/25 transition"
                    >
                      Today&apos;s Timetable ({dashboard.today_day})
                    </button>
                  </div>
                </div>

                {/* "Up Next" Countdown Card */}
                <div className="xl:col-span-5 rounded-3xl bg-white border border-slate-200 p-6 shadow-sm flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">
                        Up Next
                      </span>
                      {up_next && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-50 text-amber-700 border border-amber-200 text-xs font-bold">
                          <Clock className="w-3.5 h-3.5" />
                          {formatCountdown(up_next.start_time)}
                        </span>
                      )}
                    </div>
                    {up_next ? (
                      <>
                        <h3 className="text-lg font-bold text-slate-900 mt-3">{up_next.title}</h3>
                        <p className="text-xs font-semibold text-indigo-600 mt-1">
                          {up_next.course_code ? `${up_next.course_code} • ` : ""}
                          {up_next.location}
                        </p>
                        <p className="text-xs text-slate-600 mt-2 line-clamp-2">{up_next.description}</p>
                      </>
                    ) : (
                      <p className="text-sm text-slate-500 mt-4">No immediate deadlines or live sessions.</p>
                    )}
                  </div>

                  {up_next && (
                    <button
                      type="button"
                      onClick={() => {
                        if (up_next.course_id) handleOpenCourse(up_next.course_id);
                        else setActiveTab("calendar");
                      }}
                      className="mt-5 w-full inline-flex items-center justify-center gap-2 rounded-xl bg-slate-900 hover:bg-indigo-600 text-white text-xs font-bold py-2.5 transition"
                    >
                      <PlayCircle className="w-4 h-4" />
                      Open / Resume
                    </button>
                  )}
                </div>
              </section>

              {/* 2. Three Core Subject Progress Cards */}
              <section>
                <div className="flex items-center justify-between mb-3.5">
                  <div>
                    <h2 className="text-base font-bold text-slate-900">Core Semester Courses</h2>
                    <p className="text-xs text-slate-500">
                      Click any course card to open study notes, assignments, and live submission tracking
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab("courses")}
                    className="text-xs font-semibold text-indigo-600 hover:text-indigo-700 inline-flex items-center gap-1"
                  >
                    Open All Courses <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                  {courses
                    .filter((c) => {
                      const q = searchQuery.trim().toLowerCase();
                      if (!q) return true;
                      return (
                        c.code.toLowerCase().includes(q) ||
                        c.title.toLowerCase().includes(q) ||
                        c.faculty_name.toLowerCase().includes(q)
                      );
                    })
                    .map((course) => {
                      const theme = THEME_CLASSES[course.color_theme] || THEME_CLASSES.indigo;
                      const pct = Math.round(course.completion_pct);
                      return (
                        <div
                          key={course.id}
                          onClick={() => handleOpenCourse(course.id)}
                          className={`cursor-pointer bg-white rounded-2xl border border-slate-200 p-5 shadow-sm hover:shadow-md hover:border-indigo-300 transition flex flex-col justify-between ${theme.border}`}
                        >
                          <div>
                            <div className="flex items-center justify-between gap-2">
                              <span className={`text-xs font-bold px-2.5 py-0.5 rounded-full border ${theme.badge}`}>
                                {course.code}
                              </span>
                              <span
                                className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                                  course.attendance_pct < 75
                                    ? "bg-rose-50 text-rose-700"
                                    : "bg-slate-100 text-slate-600"
                                }`}
                              >
                                Att: {course.attendance_pct}%
                              </span>
                            </div>

                            <h3 className="text-base font-bold text-slate-900 mt-3 leading-snug">{course.title}</h3>
                            <p className="text-xs text-slate-500 mt-1">{course.faculty_name}</p>

                            {/* Progress Bar */}
                            <div className="mt-4">
                              <div className="flex items-center justify-between text-xs mb-1.5">
                                <span className="font-semibold text-slate-700">Course Progress</span>
                                <span className="font-bold text-slate-900">{pct}% completed</span>
                              </div>
                              <div className="w-full h-2.5 rounded-full bg-slate-100 overflow-hidden">
                                <div
                                  className={`h-full rounded-full transition-all duration-500 ${theme.bar}`}
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            </div>
                          </div>

                          {/* Current Assignment Status */}
                          <div className="mt-4 pt-3.5 border-t border-slate-100 text-xs">
                            {course.current_assignment ? (
                              <div className="space-y-1">
                                <div className="flex items-center justify-between">
                                  <span className="font-semibold text-slate-500">Current Assignment</span>
                                  <span
                                    className={`font-bold px-2 py-0.5 rounded text-[10px] ${
                                      course.current_assignment.submission_status === "GRADED" ||
                                      course.current_assignment.submission_status === "SUBMITTED"
                                        ? "bg-emerald-50 text-emerald-700"
                                        : "bg-amber-50 text-amber-700"
                                    }`}
                                  >
                                    {course.current_assignment.submission_status.replace("_", " ")}
                                  </span>
                                </div>
                                <p className="font-semibold text-slate-800 truncate">
                                  {course.current_assignment.title}
                                </p>
                                <p className="text-[11px] text-slate-500">
                                  Due:{" "}
                                  {new Date(course.current_assignment.due_date).toLocaleString([], {
                                    month: "short",
                                    day: "numeric",
                                    hour: "2-digit",
                                    minute: "2-digit",
                                  })}
                                </p>
                              </div>
                            ) : (
                              <p className="text-slate-400">All course assignments completed.</p>
                            )}
                          </div>
                        </div>
                      );
                    })}
                </div>
              </section>

              {/* Today's Personalized Timetable Preview */}
              <section className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <h2 className="text-base font-bold text-slate-900">
                      Today&apos;s Personalized Schedule ({dashboard.today_day})
                    </h2>
                    <p className="text-xs text-slate-500">
                      Tailored to Semester {student.semester} Section {student.section} — highlights active faculty substitutions
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab("timetable")}
                    className="text-xs font-semibold text-indigo-600 hover:text-indigo-700"
                  >
                    Full Week →
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3">
                  {dashboard.today_timetable.map((slot) => (
                    <div
                      key={slot.id}
                      className={`rounded-xl border p-3.5 ${
                        slot.is_substituted
                          ? "bg-amber-50/70 border-amber-300 ring-1 ring-amber-200"
                          : "bg-slate-50/60 border-slate-200"
                      }`}
                    >
                      <div className="flex items-center justify-between text-[11px] font-bold">
                        <span className="text-indigo-700">
                          P{slot.period_number} • {slot.start_time}–{slot.end_time}
                        </span>
                        <span className="text-slate-500">{slot.room}</span>
                      </div>
                      <p className="text-sm font-bold text-slate-900 mt-1.5">
                        {slot.course_code}: {slot.course_title}
                      </p>
                      {slot.is_substituted ? (
                        <div className="mt-2 rounded-lg bg-amber-100/80 border border-amber-300 px-2.5 py-1.5 text-[11px] text-amber-900">
                          <p className="font-bold">Faculty Substitution Active</p>
                          <p>
                            Sub: {slot.substitute_faculty_name} (for {slot.faculty_name})
                          </p>
                        </div>
                      ) : (
                        <p className="text-xs text-slate-600 mt-1.5">{slot.faculty_name}</p>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            </>
          )}

          {/* ===================== TAB 2: INTERACTIVE COURSES VIEW ===================== */}
          {activeTab === "courses" && (
            <div className="space-y-5">
              {/* Course Selector Pills */}
              <div className="flex flex-wrap items-center gap-2">
                {filteredCourseDetails.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setSelectedCourseId(c.id)}
                    className={`px-4 py-2 rounded-xl text-xs font-bold border transition ${
                      selectedCourse?.id === c.id
                        ? "bg-indigo-600 text-white border-indigo-600 shadow-sm"
                        : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                    }`}
                  >
                    {c.code} — {c.title}
                  </button>
                ))}
              </div>

              {selectedCourse && (
                <div className="space-y-5">
                  {/* Course Banner */}
                  <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div>
                      <span className="text-xs font-bold text-indigo-600 uppercase tracking-wider">
                        {selectedCourse.code} • {selectedCourse.credits} Credits
                      </span>
                      <h2 className="text-xl font-bold text-slate-900 mt-1">{selectedCourse.title}</h2>
                      <p className="text-xs text-slate-600 mt-1">
                        Faculty: <span className="font-semibold text-slate-800">{selectedCourse.faculty_name}</span> •{" "}
                        {selectedCourse.description}
                      </p>
                    </div>
                    <div className="flex items-center gap-4 shrink-0">
                      <div className="text-right">
                        <p className="text-xs text-slate-500">Completion</p>
                        <p className="text-lg font-extrabold text-indigo-600">
                          {Math.round(selectedCourse.completion_pct)}%
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-xs text-slate-500">Attendance</p>
                        <p
                          className={`text-lg font-extrabold ${
                            selectedCourse.attendance_pct < 75 ? "text-rose-600" : "text-emerald-600"
                          }`}
                        >
                          {selectedCourse.attendance_pct}%
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Two-column Feed: Assignments & Faculty Materials */}
                  <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
                    {/* Assignments Feed */}
                    <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
                      <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                        <Upload className="w-4 h-4 text-indigo-600" />
                        Assignments &amp; Submission Tracking ({selectedCourse.assignments.length})
                      </h3>
                      <div className="space-y-3">
                        {selectedCourse.assignments.map((a) => {
                          const isDone = a.submission_status === "SUBMITTED" || a.submission_status === "GRADED";
                          return (
                            <div
                              key={a.id}
                              className="rounded-xl border border-slate-200 p-4 bg-slate-50/50 space-y-2.5"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div>
                                  <h4 className="text-sm font-bold text-slate-900">{a.title}</h4>
                                  <p className="text-xs text-slate-600 mt-0.5">{a.description}</p>
                                </div>
                                <span
                                  className={`shrink-0 text-[10px] font-bold px-2.5 py-1 rounded-full ${
                                    a.submission_status === "GRADED"
                                      ? "bg-emerald-100 text-emerald-800"
                                      : a.submission_status === "SUBMITTED"
                                      ? "bg-sky-100 text-sky-800"
                                      : "bg-amber-100 text-amber-800"
                                  }`}
                                >
                                  {a.submission_status.replace("_", " ")}
                                </span>
                              </div>

                              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 pt-1">
                                <span>
                                  Due:{" "}
                                  {new Date(a.due_date).toLocaleString([], {
                                    month: "short",
                                    day: "numeric",
                                    hour: "2-digit",
                                    minute: "2-digit",
                                  })}{" "}
                                  • Max {a.max_marks} marks
                                </span>
                                {a.score !== null && a.score !== undefined && (
                                  <span className="font-bold text-emerald-700">
                                    Score: {a.score} / {a.max_marks}
                                  </span>
                                )}
                              </div>

                              {a.feedback && (
                                <p className="text-xs bg-white border border-slate-200 rounded-lg px-3 py-2 text-slate-700">
                                  <span className="font-semibold">Faculty Feedback:</span> {a.feedback}
                                </p>
                              )}

                              {!isDone && (
                                <button
                                  type="button"
                                  disabled={submittingAssignId === a.id}
                                  onClick={() => void handleSubmitAssignment(a.id)}
                                  className="w-full rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold py-2 transition disabled:opacity-60"
                                >
                                  {submittingAssignId === a.id ? "Submitting..." : "Submit Assignment Now"}
                                </button>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* Study Notes & Learning Activities */}
                    <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
                      <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                        <FileText className="w-4 h-4 text-emerald-600" />
                        Faculty Study Notes &amp; Activities ({selectedCourse.materials.length})
                      </h3>
                      <div className="space-y-3">
                        {selectedCourse.materials.map((m) => (
                          <div key={m.id} className="rounded-xl border border-slate-200 p-4 hover:border-indigo-200 transition">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-indigo-50 text-indigo-700">
                                {m.material_type} • {m.module_name}
                              </span>
                              <span className="text-[11px] text-slate-400">
                                {new Date(m.created_at).toLocaleDateString()}
                              </span>
                            </div>
                            <h4 className="text-sm font-bold text-slate-900 mt-2">{m.title}</h4>
                            <p className="text-xs text-slate-600 mt-1 leading-relaxed">{m.content_summary}</p>
                            <p className="text-[11px] text-slate-500 mt-2">Posted by {m.posted_by_name}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ===================== TAB 3: COLOR-CODED CALENDAR ===================== */}
          {activeTab === "calendar" && (
            <StudentCalendar
              events={calendarEvents}
              initialFilter={calendarFilter}
              onOpenCourse={handleOpenCourse}
            />
          )}

          {/* ===================== TAB 4: GRADES ===================== */}
          {activeTab === "grades" && gradesAtt && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {gradesAtt.enrollments.map((enr) => (
                  <div key={String(enr.id)} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
                    <span className="text-xs font-bold text-indigo-600">{String(enr.code)}</span>
                    <h3 className="text-sm font-bold text-slate-900 mt-1">{String(enr.title)}</h3>
                    <div className="mt-4 flex items-baseline justify-between">
                      <span className="text-xs text-slate-500">Internal Score</span>
                      <span className="text-2xl font-extrabold text-slate-900">{String(enr.internal_score)}%</span>
                    </div>
                  </div>
                ))}
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm overflow-x-auto">
                <h3 className="text-sm font-bold text-slate-900 mb-3">Assignment Evaluation Ledger</h3>
                <table className="w-full text-left text-xs">
                  <thead className="text-slate-500 border-b border-slate-200">
                    <tr>
                      <th className="py-2.5 pr-4">Course</th>
                      <th className="py-2.5 pr-4">Assignment</th>
                      <th className="py-2.5 pr-4">Status</th>
                      <th className="py-2.5 pr-4">Score</th>
                      <th className="py-2.5">Feedback</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {gradesAtt.submissions.map((s, idx) => (
                      <tr key={idx}>
                        <td className="py-3 pr-4 font-bold text-indigo-700">{String(s.course_code)}</td>
                        <td className="py-3 pr-4 font-semibold text-slate-900">{String(s.assignment_title)}</td>
                        <td className="py-3 pr-4">
                          <span className="px-2 py-0.5 rounded-full bg-slate-100 font-semibold text-[11px]">
                            {String(s.status || "NOT_STARTED")}
                          </span>
                        </td>
                        <td className="py-3 pr-4 font-bold text-slate-900">
                          {s.score !== null && s.score !== undefined ? `${s.score} / ${s.max_marks}` : "—"}
                        </td>
                        <td className="py-3 text-slate-600">{s.feedback ? String(s.feedback) : "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ===================== TAB 5: ATTENDANCE ===================== */}
          {activeTab === "attendance" && gradesAtt && (
            <div className="space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {courses.map((c) => (
                  <div key={c.id} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-indigo-600">{c.code}</span>
                      {c.attendance_pct < 75 ? (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-700 bg-rose-50 px-2 py-0.5 rounded-full">
                          <AlertCircle className="w-3 h-3" /> Below 75%
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full">
                          <CheckCircle2 className="w-3 h-3" /> Safe
                        </span>
                      )}
                    </div>
                    <h3 className="text-sm font-bold text-slate-900 mt-1">{c.title}</h3>
                    <p className="text-2xl font-extrabold text-slate-900 mt-3">{c.attendance_pct}%</p>
                  </div>
                ))}
              </div>

              <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm overflow-x-auto">
                <h3 className="text-sm font-bold text-slate-900 mb-3">Recent Session-by-Session Attendance Log</h3>
                <table className="w-full text-left text-xs">
                  <thead className="text-slate-500 border-b border-slate-200">
                    <tr>
                      <th className="py-2.5 pr-4">Date</th>
                      <th className="py-2.5 pr-4">Course</th>
                      <th className="py-2.5 pr-4">Period</th>
                      <th className="py-2.5 pr-4">Status</th>
                      <th className="py-2.5">Remarks</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {gradesAtt.attendance_records.map((r) => (
                      <tr key={String(r.id)}>
                        <td className="py-2.5 pr-4 font-medium text-slate-700">{String(r.date)}</td>
                        <td className="py-2.5 pr-4 font-bold text-indigo-700">{String(r.course_code)}</td>
                        <td className="py-2.5 pr-4">Period {String(r.period_number)}</td>
                        <td className="py-2.5 pr-4">
                          <span
                            className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                              r.status === "PRESENT"
                                ? "bg-emerald-50 text-emerald-700"
                                : r.status === "LATE"
                                ? "bg-amber-50 text-amber-700"
                                : "bg-rose-50 text-rose-700"
                            }`}
                          >
                            {String(r.status)}
                          </span>
                        </td>
                        <td className="py-2.5 text-slate-500">{r.remarks ? String(r.remarks) : "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ===================== TAB 6: PERSONALIZED TIMETABLE ===================== */}
          {activeTab === "timetable" && (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">
                    Personalized Timetable — Sem {student.semester} Section {student.section}
                  </h2>
                  <p className="text-xs text-slate-500">
                    Automatically filtered to your enrolled subjects with live faculty substitution highlights
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {DAYS.map((day) => (
                    <button
                      key={day}
                      type="button"
                      onClick={() => setSelectedDay(day)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                        selectedDay === day
                          ? "bg-indigo-600 text-white"
                          : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                      }`}
                    >
                      {day.slice(0, 3)}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-3">
                {daySlots.map((slot) => (
                  <div
                    key={slot.id}
                    className={`rounded-2xl border p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 ${
                      slot.is_substituted
                        ? "bg-amber-50/70 border-amber-300"
                        : "bg-slate-50/50 border-slate-200"
                    }`}
                  >
                    <div className="flex items-start gap-4">
                      <div className="px-3 py-2 rounded-xl bg-white border border-slate-200 text-center min-w-[92px]">
                        <p className="text-[11px] font-bold text-indigo-600">Period {slot.period_number}</p>
                        <p className="text-xs font-semibold text-slate-800">
                          {slot.start_time}–{slot.end_time}
                        </p>
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold px-2 py-0.5 rounded bg-indigo-50 text-indigo-700">
                            {slot.course_code}
                          </span>
                          <span className="text-xs font-medium text-slate-500">Room {slot.room}</span>
                        </div>
                        <h3 className="text-base font-bold text-slate-900 mt-1">{slot.course_title}</h3>
                        <p className="text-xs text-slate-600 mt-0.5">
                          Regular Faculty: {slot.faculty_name}
                        </p>
                      </div>
                    </div>

                    {slot.is_substituted && (
                      <div className="rounded-xl bg-amber-100 border border-amber-300 px-3.5 py-2 text-xs text-amber-950 font-semibold">
                        Substituted by {slot.substitute_faculty_name}
                        {slot.substitution_date ? ` (${slot.substitution_date})` : ""}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}

export default function StudentPortalPage() {
  return (
    <RoleGuard allowedRole="STUDENT">
      <Suspense
        fallback={
          <div className="min-h-screen flex items-center justify-center bg-slate-50">
            <div className="h-9 w-9 rounded-full border-2 border-indigo-600 border-t-transparent animate-spin" />
          </div>
        }
      >
        <StudentPortalContent />
      </Suspense>
    </RoleGuard>
  );
}
