"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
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
  Radio,
  RefreshCw,
  Search,
  Sparkles,
  Upload,
  UserCheck,
} from "lucide-react";
import { RoleGuard } from "@/components/RoleGuard";
import { ThemeToggle } from "@/components/ThemeToggle";
import { StudentCalendar } from "@/components/student/StudentCalendar";
import { ProSignInAnimation } from "@/components/ui/pro-sign-in-animation";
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
    bar: "bg-gradient-to-r from-[#4B64BF] via-[#7FA0FF] to-[#02EEFF] dark:from-white dark:via-[#D4D4D4] dark:to-[#A3A3A3]",
    badge:
      "bg-[#4B64BF]/20 text-[#3B52A8] dark:bg-[#A3A3A3]/15 dark:text-[#A3A3A3] border-[#4B64BF]/35 dark:border-[#A3A3A3]/30",
    border: "border-t-2 border-t-[#4B64BF] dark:border-t-[#A3A3A3]",
  },
  amber: {
    bar: "bg-gradient-to-r from-amber-500 via-amber-400 to-[#02EEFF] dark:from-amber-400 dark:to-[#A3A3A3]",
    badge: "bg-amber-500/15 text-amber-800 dark:text-amber-200 border-amber-500/35",
    border: "border-t-2 border-t-amber-500 dark:border-t-amber-400",
  },
  emerald: {
    bar: "bg-gradient-to-r from-emerald-500 via-teal-400 to-[#02EEFF] dark:from-emerald-400 dark:to-[#A3A3A3]",
    badge: "bg-emerald-500/15 text-emerald-800 dark:text-emerald-200 border-emerald-500/35",
    border: "border-t-2 border-t-emerald-500 dark:border-t-emerald-400",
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
        body: JSON.stringify({ notes: "Submitted via ANVORA Student Workspace" }),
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
      <ProSignInAnimation variant="portal" className="flex items-center justify-center">
        <div className="orbital-glass rounded-3xl p-8 flex flex-col items-center gap-3">
          <div className="h-9 w-9 rounded-full border-2 border-[#0891B2] dark:border-[#A3A3A3] border-t-transparent animate-spin" />
          <p className="text-sm font-medium text-slate-700 dark:text-[#A3A3A3]">Loading Student Workspace...</p>
        </div>
      </ProSignInAnimation>
    );
  }

  const { student, courses, up_next, active_live_class, summary } = dashboard;
  const avgProgress = Math.round(
    courses.reduce((acc, c) => acc + Number(c.completion_pct || 0), 0) / Math.max(courses.length, 1)
  );

  const navItems: Array<{ id: StudentTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
    { id: "courses", label: "My Courses", icon: BookOpen },
    { id: "calendar", label: "Calendar", icon: CalendarDays },
    { id: "grades", label: "Grades", icon: Award },
    { id: "attendance", label: "Attendance", icon: UserCheck },
    { id: "timetable", label: "Timetable", icon: Clock },
  ];

  return (
    <ProSignInAnimation variant="portal">
      <div className="min-h-screen flex flex-col lg:flex-row">
        {/* LEFT VERTICAL SIDEBAR (lg:w-1/4): Student Credentials Only (No Profile Picture) */}
        <aside className="w-full lg:w-1/4 lg:fixed lg:inset-y-0 lg:left-0 orbital-glass rounded-none border-t-0 border-l-0 border-b lg:border-b-0 flex flex-col gap-5 p-5 overflow-y-auto z-30">
          <div className="orbital-inset rounded-2xl p-4 flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#3B52A8] dark:text-[#A3A3A3]">
                Student Profile
              </p>
              <h2 className="text-lg font-bold font-playfair text-slate-900 dark:text-white leading-tight mt-0.5">
                {student.full_name}
              </h2>
              <p className="text-xs font-playfair font-bold text-[#0891B2] dark:text-[#A3A3A3] mt-0.5">
                {student.usn}
              </p>
            </div>
            <span
              className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border shrink-0 ${
                student.risk_level === "HIGH" || student.risk_level === "CRITICAL"
                  ? "bg-rose-500/15 text-rose-800 dark:text-rose-200 border-rose-500/35"
                  : student.risk_level === "MEDIUM" || student.risk_level === "MODERATE"
                  ? "bg-amber-500/15 text-amber-800 dark:text-amber-200 border-amber-500/35"
                  : "bg-emerald-500/15 text-emerald-800 dark:text-emerald-200 border-emerald-500/35"
              }`}
            >
              {student.risk_level}
            </span>
          </div>

          <div className="orbital-inset rounded-2xl p-4 space-y-3 text-xs">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#3B52A8] dark:text-[#A3A3A3]">
                Full Name
              </p>
              <p className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">{student.full_name}</p>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2.5 border-t border-slate-300/40 dark:border-[#A3A3A3]/20">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#3B52A8] dark:text-[#A3A3A3]">
                  USN
                </p>
                <p className="font-playfair font-bold text-[#0891B2] dark:text-white mt-0.5">{student.usn}</p>
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#3B52A8] dark:text-[#A3A3A3]">
                  Date of Birth
                </p>
                <p className="font-semibold text-slate-900 dark:text-white mt-0.5">{student.dob}</p>
              </div>
            </div>

            <div className="pt-2.5 border-t border-slate-300/40 dark:border-[#A3A3A3]/20">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#3B52A8] dark:text-[#A3A3A3]">
                Department
              </p>
              <p className="font-semibold text-slate-900 dark:text-white mt-0.5">{student.department}</p>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2.5 border-t border-slate-300/40 dark:border-[#A3A3A3]/20">
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#3B52A8] dark:text-[#A3A3A3]">
                  Semester &amp; Section
                </p>
                <p className="font-semibold text-slate-900 dark:text-white mt-0.5">
                  Sem {student.semester} • Sec {student.section}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#3B52A8] dark:text-[#A3A3A3]">
                  CGPA
                </p>
                <p className="font-extrabold text-[#0891B2] dark:text-white text-base mt-0.5">
                  {Number(student.gpa).toFixed(2)}
                </p>
              </div>
            </div>
          </div>

          <div className="orbital-inset rounded-2xl p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-700 dark:text-[#A3A3A3]">
                Overall Attendance
              </p>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                  summary.overall_attendance_pct < 75
                    ? "bg-amber-500/15 text-amber-800 dark:text-amber-200 border-amber-500/35"
                    : "bg-emerald-500/15 text-emerald-800 dark:text-emerald-200 border-emerald-500/35"
                }`}
              >
                {summary.overall_attendance_pct < 75 ? "Needs Focus" : "On Track"}
              </span>
            </div>
            <div className="flex items-baseline justify-between">
              <span className="font-extrabold text-slate-900 dark:text-white text-2xl">
                {summary.overall_attendance_pct}%
              </span>
              <span className="text-[11px] text-slate-500 dark:text-[#A3A3A3]">Min Target: 75%</span>
            </div>
            <div className="w-full h-2 rounded-full bg-slate-300/60 dark:bg-white/10 overflow-hidden">
              <div
                className={`h-full rounded-full ${
                  summary.overall_attendance_pct < 75
                    ? "bg-gradient-to-r from-rose-500 to-amber-400"
                    : "bg-gradient-to-r from-[#4B64BF] via-[#7FA0FF] to-[#02EEFF] dark:from-white dark:via-[#D4D4D4] dark:to-[#A3A3A3]"
                }`}
                style={{ width: `${Math.min(100, Math.max(0, summary.overall_attendance_pct))}%` }}
              />
            </div>
          </div>
        </aside>

        {/* MAIN CONTENT AREA */}
        <div className="w-full lg:ml-[25%] lg:w-3/4 flex flex-col min-h-screen">
          <header className="sticky top-0 z-20 orbital-header px-4 md:px-7 py-3 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="h-9 w-9 rounded-xl bg-gradient-to-br from-[#02EEFF]/25 to-[#4B64BF]/35 dark:from-white/10 dark:to-[#A3A3A3]/10 border border-[#4B64BF]/35 dark:border-[#A3A3A3]/30 text-[#0891B2] dark:text-white flex items-center justify-center">
                  <GraduationCap className="w-5 h-5" />
                </div>
                <div>
                  <h1 className="text-base font-extrabold font-playfair text-slate-900 dark:text-white leading-tight">
                    Dashboard
                  </h1>
                  <p className="text-[11px] text-[#3B52A8] dark:text-[#A3A3A3]">
                    ANVORA - Connect Intelligent for Education
                  </p>
                </div>
              </div>

              <div className="relative flex-1 min-w-[200px] max-w-md">
                <Search className="w-4 h-4 text-[#3B52A8] dark:text-[#A3A3A3] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search courses, notes, assignments, or faculty..."
                  className="orbital-input w-full rounded-xl pl-10 pr-4 py-2 text-xs md:text-sm focus:outline-none focus:border-[#0891B2] dark:focus:border-[#A3A3A3] transition"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <ThemeToggle />

                <button
                  type="button"
                  onClick={() => {
                    setCalendarFilter("COLLEGE_EVENT");
                    setActiveTab("calendar");
                  }}
                  className={`cursor-pointer px-3 py-1.5 rounded-full text-xs font-semibold border transition ${
                    activeTab === "calendar" && calendarFilter === "COLLEGE_EVENT"
                      ? "bg-[#4B64BF]/25 text-[#3B52A8] dark:bg-[#A3A3A3] dark:text-[#0A0A0A] border-[#0891B2] dark:border-[#A3A3A3]"
                      : "orbital-inset text-slate-700 dark:text-[#A3A3A3]"
                  }`}
                >
                  College Events
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setCalendarFilter("LIVE_CLASS");
                    setActiveTab("calendar");
                  }}
                  className={`cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition ${
                    active_live_class
                      ? "bg-[#02EEFF]/15 text-[#0E7490] dark:bg-[#A3A3A3]/15 dark:text-white border-[#0891B2] dark:border-[#A3A3A3]/55"
                      : "orbital-inset text-slate-700 dark:text-[#A3A3A3]"
                  }`}
                >
                  <Radio
                    className={`w-3.5 h-3.5 ${active_live_class ? "text-[#0891B2] dark:text-white" : ""}`}
                  />
                  {active_live_class ? "Live Class Soon" : `${summary.upcoming_live_classes} Live Sessions`}
                </button>

                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setShowNotifications((v) => !v)}
                    className="cursor-pointer relative p-2 rounded-xl orbital-inset text-slate-700 dark:text-[#E5E5E5]"
                    aria-label="Notifications"
                  >
                    <Bell className="w-4 h-4" />
                    {unreadCount > 0 && (
                      <span className="absolute -top-1 -right-1 h-4 min-w-[16px] px-1 rounded-full bg-[#02EEFF] text-[#070B19] dark:bg-[#A3A3A3] dark:text-[#0A0A0A] text-[10px] font-extrabold flex items-center justify-center">
                        {unreadCount}
                      </span>
                    )}
                  </button>

                  {showNotifications && (
                    <div className="absolute right-0 mt-2 w-80 sm:w-96 orbital-glass rounded-2xl p-4 z-50">
                      <div className="flex items-center justify-between pb-2.5 border-b border-slate-300/40 dark:border-[#A3A3A3]/20">
                        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-[#A3A3A3]">
                          Notifications ({unreadCount} unread)
                        </h3>
                        <button
                          type="button"
                          onClick={handleMarkAllRead}
                          className="cursor-pointer text-xs font-semibold text-[#0891B2] dark:text-white"
                        >
                          Mark all read
                        </button>
                      </div>
                      <div className="mt-2 space-y-2 max-h-72 overflow-y-auto">
                        {notifications.length === 0 ? (
                          <p className="text-xs text-slate-500 dark:text-[#A3A3A3] py-4 text-center">
                            No notifications yet.
                          </p>
                        ) : (
                          notifications.map((n) => (
                            <div
                              key={n.id}
                              className={`p-2.5 rounded-xl border text-xs ${
                                n.is_read
                                  ? "orbital-inset text-slate-600 dark:text-[#A3A3A3]"
                                  : "bg-[#4B64BF]/15 border-[#0891B2]/45 dark:border-[#A3A3A3]/35 text-slate-900 dark:text-white"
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
                  className="cursor-pointer p-2 rounded-xl orbital-inset text-slate-700 dark:text-[#E5E5E5]"
                  title="Refresh Workspace"
                  aria-label="Refresh Workspace"
                >
                  <RefreshCw className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    logout();
                    router.push("/login");
                  }}
                  className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/30 border border-rose-500/35 text-rose-700 dark:text-rose-200 text-xs font-semibold transition"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Sign Out
                </button>
              </div>
            </div>

            <nav
              aria-label="Student portal navigation"
              className="orbital-inset flex items-center gap-1.5 overflow-x-auto p-1 rounded-2xl"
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
                    className={`cursor-pointer shrink-0 inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold transition ${
                      isActive
                        ? "bg-[#02EEFF]/20 text-[#0E7490] dark:bg-[#A3A3A3] dark:text-[#0A0A0A] border border-[#0891B2]/40 dark:border-[#A3A3A3]"
                        : "text-slate-600 dark:text-[#A3A3A3] hover:text-slate-900 dark:hover:text-white hover:bg-white/60 dark:hover:bg-white/10 border border-transparent"
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{item.label}</span>
                    {item.id === "courses" && (
                      <span
                        className={`text-[10px] px-1.5 py-0.5 rounded-full font-bold ${
                          isActive
                            ? "bg-[#02EEFF] text-[#070B19] dark:bg-[#0A0A0A] dark:text-white"
                            : "bg-slate-200 dark:bg-white/10 text-slate-800 dark:text-[#E5E5E5]"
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
            <div className="mx-4 md:mx-7 mt-4 rounded-xl bg-[#02EEFF]/15 dark:bg-[#171717] border border-[#0891B2]/45 dark:border-[#A3A3A3]/40 text-slate-900 dark:text-white px-4 py-2.5 text-xs font-medium flex items-center justify-between shadow-md">
              <span>{toast}</span>
              <button
                type="button"
                onClick={() => setToast(null)}
                className="cursor-pointer text-[#0891B2] dark:text-[#A3A3A3] hover:text-white ml-4"
              >
                Dismiss
              </button>
            </div>
          )}

          <main className="flex-1 p-4 md:p-7 space-y-6">
            {activeTab === "dashboard" && (
              <>
                <section className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
                  <div className="xl:col-span-7 orbital-glass rounded-3xl p-6 md:p-7 flex flex-col justify-between">
                    <div>
                      <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#4B64BF]/20 dark:bg-[#A3A3A3]/15 border border-[#4B64BF]/35 dark:border-[#A3A3A3]/30 text-[#3B52A8] dark:text-[#A3A3A3] text-xs font-semibold mb-3">
                        <Sparkles className="w-3.5 h-3.5 text-[#0891B2] dark:text-white" />
                        CSE Sem {student.semester} • Section {student.section} • {student.usn}
                      </div>
                      <h2 className="text-2xl md:text-3xl font-bold font-playfair tracking-tight text-slate-900 dark:text-white">
                        {getGreeting()}, {student.full_name}
                      </h2>
                      <p className="mt-2 text-sm text-slate-700 dark:text-[#A3A3A3] leading-relaxed max-w-xl">
                        You have{" "}
                        <span className="font-bold text-[#0891B2] dark:text-white">
                          {summary.pending_deadlines_week} pending deadline(s)
                        </span>{" "}
                        this week and{" "}
                        <span className="font-bold text-[#3B52A8] dark:text-white">
                          {summary.upcoming_live_classes} upcoming live session(s)
                        </span>
                        . Stay ahead by reviewing today&apos;s timetable and lab submissions.
                      </p>
                    </div>

                    <div className="mt-5 flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        onClick={() => setActiveTab("courses")}
                        className="cursor-pointer px-4 py-2 rounded-xl bg-gradient-to-r from-[#02EEFF] to-[#7FA0FF] dark:from-white dark:to-[#A3A3A3] text-[#070B19] dark:text-[#0A0A0A] text-xs font-extrabold hover:brightness-110 transition"
                      >
                        View Course Feeds
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveTab("timetable")}
                        className="cursor-pointer px-4 py-2 rounded-xl orbital-inset text-slate-800 dark:text-white text-xs font-semibold"
                      >
                        Today&apos;s Timetable ({dashboard.today_day})
                      </button>
                    </div>
                  </div>

                  <div className="xl:col-span-5 orbital-glass rounded-3xl p-6 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold uppercase tracking-wider text-[#0891B2] dark:text-white">
                          Up Next
                        </span>
                        {up_next && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-500/15 text-amber-800 dark:text-amber-200 border border-amber-500/35 text-xs font-bold">
                            <Clock className="w-3.5 h-3.5" />
                            {formatCountdown(up_next.start_time)}
                          </span>
                        )}
                      </div>
                      {up_next ? (
                        <>
                          <h3 className="text-lg font-bold font-playfair text-slate-900 dark:text-white mt-3">
                            {up_next.title}
                          </h3>
                          <p className="text-xs font-semibold text-[#3B52A8] dark:text-[#A3A3A3] mt-1">
                            {up_next.course_code ? `${up_next.course_code} • ` : ""}
                            {up_next.location}
                          </p>
                          <p className="text-xs text-slate-600 dark:text-[#A3A3A3] mt-2 line-clamp-2">
                            {up_next.description}
                          </p>
                        </>
                      ) : (
                        <p className="text-sm text-slate-500 dark:text-[#A3A3A3] mt-4">
                          No immediate deadlines or live sessions.
                        </p>
                      )}
                    </div>

                    {up_next && (
                      <button
                        type="button"
                        onClick={() => {
                          if (up_next.course_id) handleOpenCourse(up_next.course_id);
                          else setActiveTab("calendar");
                        }}
                        className="cursor-pointer mt-5 w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#4B64BF]/25 hover:bg-[#02EEFF]/25 dark:bg-[#0A0A0A] dark:hover:bg-[#1F1F1F] border border-[#4B64BF]/40 dark:border-[#A3A3A3]/30 text-slate-900 dark:text-white text-xs font-bold py-2.5 transition"
                      >
                        <PlayCircle className="w-4 h-4 text-[#0891B2] dark:text-[#A3A3A3]" />
                        Open / Resume
                      </button>
                    )}
                  </div>
                </section>

                <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                  {[
                    {
                      label: "Active Courses",
                      value: String(courses.length),
                      accent: "text-[#0891B2] dark:text-white",
                    },
                    {
                      label: "Average Progress",
                      value: `${avgProgress}%`,
                      accent: "text-[#3B52A8] dark:text-[#A3A3A3]",
                    },
                    {
                      label: "Weekly Deadlines",
                      value: String(summary.pending_deadlines_week),
                      accent:
                        summary.pending_deadlines_week > 0
                          ? "text-amber-700 dark:text-amber-300"
                          : "text-emerald-700 dark:text-emerald-300",
                    },
                    {
                      label: "Live Classes",
                      value: String(summary.upcoming_live_classes),
                      accent: "text-emerald-700 dark:text-emerald-300",
                    },
                  ].map((kpi) => (
                    <div key={kpi.label} className="orbital-glass rounded-2xl p-4">
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-[#A3A3A3]">
                        {kpi.label}
                      </p>
                      <p className={`text-2xl font-extrabold mt-1 ${kpi.accent}`}>{kpi.value}</p>
                    </div>
                  ))}
                </section>

                <section>
                  <div className="flex items-center justify-between mb-3.5">
                    <div>
                      <h2 className="text-base font-bold font-playfair text-slate-900 dark:text-white">
                        Core Semester Courses
                      </h2>
                      <p className="text-xs text-slate-600 dark:text-[#A3A3A3]">
                        Click any course card to open study notes, assignments, and live submission tracking
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab("courses")}
                      className="cursor-pointer text-xs font-semibold text-[#0891B2] dark:text-white inline-flex items-center gap-1"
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
                            className={`cursor-pointer orbital-glass rounded-3xl p-5 hover:border-[#0891B2] dark:hover:border-[#A3A3A3]/50 transition flex flex-col justify-between ${theme.border}`}
                          >
                            <div>
                              <div className="flex items-center justify-between gap-2">
                                <span className={`text-xs font-bold px-2.5 py-0.5 rounded-full border ${theme.badge}`}>
                                  {course.code}
                                </span>
                                <span
                                  className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${
                                    course.attendance_pct < 75
                                      ? "bg-rose-500/15 text-rose-700 dark:text-rose-200 border-rose-500/35"
                                      : "bg-emerald-500/15 text-emerald-700 dark:text-emerald-200 border-emerald-500/35"
                                  }`}
                                >
                                  Att: {course.attendance_pct}%
                                </span>
                              </div>

                              <h3 className="text-base font-bold font-playfair text-slate-900 dark:text-white mt-3 leading-snug">
                                {course.title}
                              </h3>
                              <p className="text-xs text-slate-600 dark:text-[#A3A3A3] mt-1">{course.faculty_name}</p>

                              <div className="mt-4">
                                <div className="flex items-center justify-between text-xs mb-1.5">
                                  <span className="font-semibold text-slate-700 dark:text-[#A3A3A3]">
                                    Course Progress
                                  </span>
                                  <span className="font-bold text-[#0891B2] dark:text-white">
                                    {pct}% completed
                                  </span>
                                </div>
                                <div className="w-full h-2.5 rounded-full bg-slate-300/60 dark:bg-white/10 overflow-hidden">
                                  <div
                                    className={`h-full rounded-full transition-all duration-500 ${theme.bar}`}
                                    style={{ width: `${pct}%` }}
                                  />
                                </div>
                              </div>
                            </div>

                            <div className="mt-4 pt-3.5 border-t border-slate-300/40 dark:border-[#A3A3A3]/20 text-xs">
                              {course.current_assignment ? (
                                <div className="space-y-1">
                                  <div className="flex items-center justify-between">
                                    <span className="font-semibold text-slate-500 dark:text-[#A3A3A3]">
                                      Current Assignment
                                    </span>
                                    <span
                                      className={`font-bold px-2 py-0.5 rounded text-[10px] border ${
                                        course.current_assignment.submission_status === "GRADED" ||
                                        course.current_assignment.submission_status === "SUBMITTED"
                                          ? "bg-emerald-500/15 text-emerald-800 dark:text-emerald-200 border-emerald-500/30"
                                          : "bg-amber-500/15 text-amber-800 dark:text-amber-200 border-amber-500/30"
                                      }`}
                                    >
                                      {course.current_assignment.submission_status.replace("_", " ")}
                                    </span>
                                  </div>
                                  <p className="font-semibold text-slate-900 dark:text-white truncate">
                                    {course.current_assignment.title}
                                  </p>
                                  <p className="text-[11px] text-slate-500 dark:text-[#A3A3A3]">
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
                                <p className="text-slate-500 dark:text-[#A3A3A3]">All course assignments completed.</p>
                              )}
                            </div>
                          </div>
                        );
                      })}
                  </div>
                </section>

                <section className="grid grid-cols-1 xl:grid-cols-12 gap-5">
                  <div className="xl:col-span-5 orbital-glass rounded-3xl p-5 space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <h2 className="text-base font-bold font-playfair text-slate-900 dark:text-white">
                          Attendance Breakdown
                        </h2>
                        <p className="text-xs text-slate-600 dark:text-[#A3A3A3]">Subject-wise vs 75% threshold</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setActiveTab("attendance")}
                        className="cursor-pointer text-xs font-semibold text-[#0891B2] dark:text-white"
                      >
                        Full Log →
                      </button>
                    </div>
                    <div className="space-y-3">
                      {courses.map((c) => {
                        const isLow = c.attendance_pct < 75;
                        return (
                          <div key={c.id} className="orbital-inset rounded-2xl p-3 space-y-2">
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-bold text-slate-900 dark:text-white">{c.code}</span>
                              <span
                                className={`font-extrabold ${
                                  isLow ? "text-rose-600 dark:text-rose-300" : "text-emerald-700 dark:text-emerald-300"
                                }`}
                              >
                                {c.attendance_pct}%
                              </span>
                            </div>
                            <div className="w-full h-2 rounded-full bg-slate-300/60 dark:bg-white/10 overflow-hidden">
                              <div
                                className={`h-full rounded-full ${
                                  isLow
                                    ? "bg-gradient-to-r from-rose-500 to-amber-400"
                                    : "bg-gradient-to-r from-[#4B64BF] to-[#02EEFF] dark:from-white dark:to-[#A3A3A3]"
                                }`}
                                style={{ width: `${Math.min(100, c.attendance_pct)}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="xl:col-span-7 orbital-glass rounded-3xl p-5 space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <h2 className="text-base font-bold font-playfair text-slate-900 dark:text-white">
                          Today&apos;s Personalized Schedule ({dashboard.today_day})
                        </h2>
                        <p className="text-xs text-slate-600 dark:text-[#A3A3A3]">
                          Tailored to Semester {student.semester} Section {student.section} — highlights active faculty
                          substitutions
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setActiveTab("timetable")}
                        className="cursor-pointer text-xs font-semibold text-[#0891B2] dark:text-white"
                      >
                        Full Week →
                      </button>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {dashboard.today_timetable.map((slot) => (
                        <div
                          key={slot.id}
                          className={`rounded-2xl border p-3.5 ${
                            slot.is_substituted
                              ? "bg-amber-500/15 border-amber-500/50"
                              : "orbital-inset"
                          }`}
                        >
                          <div className="flex items-center justify-between text-[11px] font-bold">
                            <span className="text-[#0891B2] dark:text-white">
                              P{slot.period_number} • {slot.start_time}–{slot.end_time}
                            </span>
                            <span className="text-slate-500 dark:text-[#A3A3A3]">{slot.room}</span>
                          </div>
                          <p className="text-sm font-bold text-slate-900 dark:text-white mt-1.5">
                            {slot.course_code}: {slot.course_title}
                          </p>
                          {slot.is_substituted ? (
                            <div className="mt-2 rounded-lg bg-amber-500/20 border border-amber-500/40 px-2.5 py-1.5 text-[11px] text-amber-900 dark:text-amber-100">
                              <p className="font-bold">Faculty Substitution Active</p>
                              <p>
                                Sub: {slot.substitute_faculty_name} (for {slot.faculty_name})
                              </p>
                            </div>
                          ) : (
                            <p className="text-xs text-slate-600 dark:text-[#A3A3A3] mt-1.5">{slot.faculty_name}</p>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                </section>
              </>
            )}

            {activeTab === "courses" && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center gap-2">
                  {filteredCourseDetails.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setSelectedCourseId(c.id)}
                      className={`cursor-pointer px-4 py-2 rounded-xl text-xs font-bold border transition ${
                        selectedCourse?.id === c.id
                          ? "bg-[#02EEFF]/20 text-[#0E7490] dark:bg-[#A3A3A3] dark:text-[#0A0A0A] border-[#0891B2] dark:border-[#A3A3A3]"
                          : "orbital-inset text-slate-700 dark:text-[#A3A3A3]"
                      }`}
                    >
                      {c.code} — {c.title}
                    </button>
                  ))}
                </div>

                {selectedCourse && (
                  <div className="space-y-5">
                    <div className="orbital-glass rounded-3xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
                      <div>
                        <span className="text-xs font-bold text-[#0891B2] dark:text-white uppercase tracking-wider">
                          {selectedCourse.code} • {selectedCourse.credits} Credits
                        </span>
                        <h2 className="text-xl font-bold font-playfair text-slate-900 dark:text-white mt-1">
                          {selectedCourse.title}
                        </h2>
                        <p className="text-xs text-slate-600 dark:text-[#A3A3A3] mt-1">
                          Faculty:{" "}
                          <span className="font-semibold text-slate-900 dark:text-[#A3A3A3]">
                            {selectedCourse.faculty_name}
                          </span>{" "}
                          • {selectedCourse.description}
                        </p>
                      </div>
                      <div className="flex items-center gap-4 shrink-0">
                        <div className="text-right">
                          <p className="text-xs text-slate-500 dark:text-[#A3A3A3]">Completion</p>
                          <p className="text-lg font-extrabold text-[#0891B2] dark:text-white">
                            {Math.round(selectedCourse.completion_pct)}%
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="text-xs text-slate-500 dark:text-[#A3A3A3]">Attendance</p>
                          <p
                            className={`text-lg font-extrabold ${
                              selectedCourse.attendance_pct < 75
                                ? "text-rose-600 dark:text-rose-300"
                                : "text-emerald-700 dark:text-emerald-300"
                            }`}
                          >
                            {selectedCourse.attendance_pct}%
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 xl:grid-cols-2 gap-5">
                      <div className="orbital-glass rounded-3xl p-5 space-y-4">
                        <h3 className="text-sm font-bold font-playfair text-slate-900 dark:text-white flex items-center gap-2">
                          <Upload className="w-4 h-4 text-[#0891B2] dark:text-white" />
                          Assignments &amp; Submission Tracking ({selectedCourse.assignments.length})
                        </h3>
                        <div className="space-y-3">
                          {selectedCourse.assignments.map((a) => {
                            const isDone = a.submission_status === "SUBMITTED" || a.submission_status === "GRADED";
                            return (
                              <div key={a.id} className="orbital-inset rounded-2xl p-4 space-y-2.5">
                                <div className="flex items-start justify-between gap-2">
                                  <div>
                                    <h4 className="text-sm font-bold text-slate-900 dark:text-white">{a.title}</h4>
                                    <p className="text-xs text-slate-600 dark:text-[#A3A3A3] mt-0.5">{a.description}</p>
                                  </div>
                                  <span
                                    className={`shrink-0 text-[10px] font-bold px-2.5 py-1 rounded-full border ${
                                      a.submission_status === "GRADED"
                                        ? "bg-emerald-500/15 text-emerald-800 dark:text-emerald-200 border-emerald-500/35"
                                        : a.submission_status === "SUBMITTED"
                                        ? "bg-[#02EEFF]/15 text-[#0E7490] dark:text-white border-[#0891B2]/35"
                                        : "bg-amber-500/15 text-amber-800 dark:text-amber-200 border-amber-500/35"
                                    }`}
                                  >
                                    {a.submission_status.replace("_", " ")}
                                  </span>
                                </div>

                                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-[#A3A3A3] pt-1">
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
                                    <span className="font-bold text-emerald-700 dark:text-emerald-300">
                                      Score: {a.score} / {a.max_marks}
                                    </span>
                                  )}
                                </div>

                                {a.feedback && (
                                  <p className="text-xs bg-white/60 dark:bg-white/5 border border-slate-300/40 dark:border-[#A3A3A3]/20 rounded-xl px-3 py-2 text-slate-800 dark:text-[#E5E5E5]">
                                    <span className="font-semibold text-[#3B52A8] dark:text-[#A3A3A3]">
                                      Faculty Feedback:
                                    </span>{" "}
                                    {a.feedback}
                                  </p>
                                )}

                                {!isDone && (
                                  <button
                                    type="button"
                                    disabled={submittingAssignId === a.id}
                                    onClick={() => void handleSubmitAssignment(a.id)}
                                    className="cursor-pointer w-full rounded-xl bg-gradient-to-r from-[#02EEFF] to-[#7FA0FF] dark:from-white dark:to-[#A3A3A3] text-[#070B19] dark:text-[#0A0A0A] text-xs font-extrabold py-2 transition disabled:opacity-60"
                                  >
                                    {submittingAssignId === a.id ? "Submitting..." : "Submit Assignment Now"}
                                  </button>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      <div className="orbital-glass rounded-3xl p-5 space-y-4">
                        <h3 className="text-sm font-bold font-playfair text-slate-900 dark:text-white flex items-center gap-2">
                          <FileText className="w-4 h-4 text-emerald-600 dark:text-emerald-300" />
                          Faculty Study Notes &amp; Activities ({selectedCourse.materials.length})
                        </h3>
                        <div className="space-y-3">
                          {selectedCourse.materials.map((m) => (
                            <div
                              key={m.id}
                              className="orbital-inset rounded-2xl p-4 hover:border-[#0891B2] dark:hover:border-[#A3A3A3]/45 transition"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-[#4B64BF]/20 text-[#3B52A8] dark:text-[#A3A3A3]">
                                  {m.material_type} • {m.module_name}
                                </span>
                                <span className="text-[11px] text-slate-500 dark:text-[#A3A3A3]">
                                  {new Date(m.created_at).toLocaleDateString()}
                                </span>
                              </div>
                              <h4 className="text-sm font-bold text-slate-900 dark:text-white mt-2">{m.title}</h4>
                              <p className="text-xs text-slate-600 dark:text-[#A3A3A3] mt-1 leading-relaxed">
                                {m.content_summary}
                              </p>
                              <p className="text-[11px] text-[#3B52A8] dark:text-[#A3A3A3] mt-2">
                                Posted by {m.posted_by_name}
                              </p>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {activeTab === "calendar" && (
              <StudentCalendar
                events={calendarEvents}
                initialFilter={calendarFilter}
                onOpenCourse={handleOpenCourse}
              />
            )}

            {activeTab === "grades" && gradesAtt && (
              <div className="space-y-5">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {gradesAtt.enrollments.map((enr) => (
                    <div key={String(enr.id)} className="orbital-glass rounded-3xl p-5">
                      <span className="text-xs font-bold text-[#0891B2] dark:text-white">{String(enr.code)}</span>
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white mt-1">{String(enr.title)}</h3>
                      <div className="mt-4 flex items-baseline justify-between">
                        <span className="text-xs text-slate-500 dark:text-[#A3A3A3]">Internal Score</span>
                        <span className="text-2xl font-extrabold text-slate-900 dark:text-white">
                          {String(enr.internal_score)}%
                        </span>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="orbital-glass rounded-3xl p-5 overflow-x-auto">
                  <h3 className="text-sm font-bold font-playfair text-slate-900 dark:text-white mb-3">
                    Assignment Evaluation Ledger
                  </h3>
                  <table className="w-full text-left text-xs">
                    <thead className="text-[#3B52A8] dark:text-[#A3A3A3] border-b border-slate-300/40 dark:border-[#A3A3A3]/20">
                      <tr>
                        <th className="py-2.5 pr-4">Course</th>
                        <th className="py-2.5 pr-4">Assignment</th>
                        <th className="py-2.5 pr-4">Status</th>
                        <th className="py-2.5 pr-4">Score</th>
                        <th className="py-2.5">Feedback</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-300/30 dark:divide-[#A3A3A3]/15">
                      {gradesAtt.submissions.map((s, idx) => (
                        <tr key={idx}>
                          <td className="py-3 pr-4 font-bold text-[#0891B2] dark:text-white">
                            {String(s.course_code)}
                          </td>
                          <td className="py-3 pr-4 font-semibold text-slate-900 dark:text-white">
                            {String(s.assignment_title)}
                          </td>
                          <td className="py-3 pr-4">
                            <span className="px-2 py-0.5 rounded-full bg-slate-200/70 dark:bg-white/10 text-slate-800 dark:text-[#E5E5E5] font-semibold text-[11px]">
                              {String(s.status || "NOT_STARTED")}
                            </span>
                          </td>
                          <td className="py-3 pr-4 font-bold text-slate-900 dark:text-white">
                            {s.score !== null && s.score !== undefined ? `${s.score} / ${s.max_marks}` : "—"}
                          </td>
                          <td className="py-3 text-slate-600 dark:text-[#A3A3A3]">
                            {s.feedback ? String(s.feedback) : "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {activeTab === "attendance" && gradesAtt && (
              <div className="space-y-5">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {courses.map((c) => (
                    <div key={c.id} className="orbital-glass rounded-3xl p-5 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-[#0891B2] dark:text-white">{c.code}</span>
                        {c.attendance_pct < 75 ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-700 dark:text-rose-200 bg-rose-500/15 border border-rose-500/35 px-2 py-0.5 rounded-full">
                            <AlertCircle className="w-3 h-3" /> Below 75%
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-200 bg-emerald-500/15 border border-emerald-500/35 px-2 py-0.5 rounded-full">
                            <CheckCircle2 className="w-3 h-3" /> Safe
                          </span>
                        )}
                      </div>
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white">{c.title}</h3>
                      <p className="text-2xl font-extrabold text-slate-900 dark:text-white">{c.attendance_pct}%</p>
                    </div>
                  ))}
                </div>

                <div className="orbital-glass rounded-3xl p-5 overflow-x-auto">
                  <h3 className="text-sm font-bold font-playfair text-slate-900 dark:text-white mb-3">
                    Recent Session-by-Session Attendance Log
                  </h3>
                  <table className="w-full text-left text-xs">
                    <thead className="text-[#3B52A8] dark:text-[#A3A3A3] border-b border-slate-300/40 dark:border-[#A3A3A3]/20">
                      <tr>
                        <th className="py-2.5 pr-4">Date</th>
                        <th className="py-2.5 pr-4">Course</th>
                        <th className="py-2.5 pr-4">Period</th>
                        <th className="py-2.5 pr-4">Status</th>
                        <th className="py-2.5">Remarks</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-300/30 dark:divide-[#A3A3A3]/15">
                      {gradesAtt.attendance_records.map((r) => (
                        <tr key={String(r.id)}>
                          <td className="py-2.5 pr-4 font-medium text-slate-800 dark:text-[#E5E5E5]">
                            {String(r.date)}
                          </td>
                          <td className="py-2.5 pr-4 font-bold text-[#0891B2] dark:text-white">
                            {String(r.course_code)}
                          </td>
                          <td className="py-2.5 pr-4 text-slate-600 dark:text-[#A3A3A3]">
                            Period {String(r.period_number)}
                          </td>
                          <td className="py-2.5 pr-4">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[11px] font-bold border ${
                                r.status === "PRESENT"
                                  ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-200 border-emerald-500/35"
                                  : r.status === "LATE"
                                  ? "bg-amber-500/15 text-amber-800 dark:text-amber-200 border-amber-500/35"
                                  : "bg-rose-500/15 text-rose-700 dark:text-rose-200 border-rose-500/35"
                              }`}
                            >
                              {String(r.status)}
                            </span>
                          </td>
                          <td className="py-2.5 text-slate-500 dark:text-[#A3A3A3]">
                            {r.remarks ? String(r.remarks) : "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {activeTab === "timetable" && (
              <div className="orbital-glass rounded-3xl p-6 space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-bold font-playfair text-slate-900 dark:text-white">
                      Personalized Timetable — Sem {student.semester} Section {student.section}
                    </h2>
                    <p className="text-xs text-slate-600 dark:text-[#A3A3A3]">
                      Automatically filtered to your enrolled subjects with live faculty substitution highlights
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {DAYS.map((day) => (
                      <button
                        key={day}
                        type="button"
                        onClick={() => setSelectedDay(day)}
                        className={`cursor-pointer px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                          selectedDay === day
                            ? "bg-[#02EEFF]/20 text-[#0E7490] dark:bg-[#A3A3A3] dark:text-[#0A0A0A] border-[#0891B2] dark:border-[#A3A3A3]"
                            : "orbital-inset text-slate-700 dark:text-[#A3A3A3]"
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
                        slot.is_substituted ? "bg-amber-500/15 border-amber-500/50" : "orbital-inset"
                      }`}
                    >
                      <div className="flex items-start gap-4">
                        <div className="px-3 py-2 rounded-xl bg-white/80 dark:bg-[#0A0A0A] border border-slate-300/50 dark:border-[#A3A3A3]/25 text-center min-w-[92px]">
                          <p className="text-[11px] font-bold text-[#0891B2] dark:text-white">
                            Period {slot.period_number}
                          </p>
                          <p className="text-xs font-semibold text-slate-900 dark:text-white">
                            {slot.start_time}–{slot.end_time}
                          </p>
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold px-2 py-0.5 rounded bg-[#4B64BF]/20 text-[#3B52A8] dark:text-[#A3A3A3]">
                              {slot.course_code}
                            </span>
                            <span className="text-xs font-medium text-slate-500 dark:text-[#A3A3A3]">
                              Room {slot.room}
                            </span>
                          </div>
                          <h3 className="text-base font-bold text-slate-900 dark:text-white mt-1">
                            {slot.course_title}
                          </h3>
                          <p className="text-xs text-slate-600 dark:text-[#A3A3A3] mt-0.5">
                            Regular Faculty: {slot.faculty_name}
                          </p>
                        </div>
                      </div>

                      {slot.is_substituted && (
                        <div className="rounded-xl bg-amber-500/20 border border-amber-500/45 px-3.5 py-2 text-xs text-amber-900 dark:text-amber-100 font-semibold">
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
    </ProSignInAnimation>
  );
}

export default function StudentPortalPage() {
  return (
    <RoleGuard allowedRole="STUDENT">
      <Suspense
        fallback={
          <ProSignInAnimation variant="portal" className="flex items-center justify-center">
            <div className="h-9 w-9 rounded-full border-2 border-[#0891B2] dark:border-[#A3A3A3] border-t-transparent animate-spin" />
          </ProSignInAnimation>
        }
      >
        <StudentPortalContent />
      </Suspense>
    </RoleGuard>
  );
}
