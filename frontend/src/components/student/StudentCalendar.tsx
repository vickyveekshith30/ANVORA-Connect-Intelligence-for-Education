"use client";

import React, { useMemo, useState } from "react";
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight, Clock, MapPin, Radio } from "lucide-react";
import type { CalendarEvent } from "@/lib/types";

const EVENT_COLORS: Record<
  CalendarEvent["event_type"],
  { label: string; badge: string; dot: string; cardBorder: string }
> = {
  ASSIGNMENT_DEADLINE: {
    label: "Assignment Deadline",
    badge: "bg-rose-50 text-rose-700 border-rose-200",
    dot: "bg-rose-500",
    cardBorder: "border-l-4 border-l-rose-500",
  },
  COURSE_SESSION: {
    label: "Course Session",
    badge: "bg-indigo-50 text-indigo-700 border-indigo-200",
    dot: "bg-indigo-500",
    cardBorder: "border-l-4 border-l-indigo-500",
  },
  LIVE_CLASS: {
    label: "Live Class",
    badge: "bg-emerald-50 text-emerald-700 border-emerald-200",
    dot: "bg-emerald-500",
    cardBorder: "border-l-4 border-l-emerald-500",
  },
  EXAM: {
    label: "Exam",
    badge: "bg-amber-50 text-amber-700 border-amber-200",
    dot: "bg-amber-500",
    cardBorder: "border-l-4 border-l-amber-500",
  },
  COLLEGE_EVENT: {
    label: "College Event",
    badge: "bg-violet-50 text-violet-700 border-violet-200",
    dot: "bg-violet-500",
    cardBorder: "border-l-4 border-l-violet-500",
  },
};

export function StudentCalendar({
  events,
  initialFilter = "ALL",
  onOpenCourse,
}: {
  events: CalendarEvent[];
  initialFilter?: string;
  onOpenCourse?: (courseId: string) => void;
}) {
  const [viewMode, setViewMode] = useState<"month" | "week">("month");
  const [typeFilter, setTypeFilter] = useState<string>(initialFilter);
  const [cursorDate, setCursorDate] = useState<Date>(() => new Date());
  const [selectedDateKey, setSelectedDateKey] = useState<string>(() => new Date().toISOString().slice(0, 10));

  const filteredEvents = useMemo(() => {
    if (typeFilter === "ALL") return events;
    return events.filter((e) => e.event_type === typeFilter);
  }, [events, typeFilter]);

  const eventsByDate = useMemo(() => {
    const map: Record<string, CalendarEvent[]> = {};
    for (const ev of filteredEvents) {
      const key = new Date(ev.start_time).toISOString().slice(0, 10);
      if (!map[key]) map[key] = [];
      map[key].push(ev);
    }
    return map;
  }, [filteredEvents]);

  const monthCells = useMemo(() => {
    const year = cursorDate.getFullYear();
    const month = cursorDate.getMonth();
    const first = new Date(year, month, 1);
    const startOffset = (first.getDay() + 6) % 7; // Monday start
    const gridStart = new Date(year, month, 1 - startOffset);
    const cells: Date[] = [];
    for (let i = 0; i < 42; i++) {
      const d = new Date(gridStart);
      d.setDate(gridStart.getDate() + i);
      cells.push(d);
    }
    return cells;
  }, [cursorDate]);

  const weekCells = useMemo(() => {
    const d = new Date(cursorDate);
    const dayOffset = (d.getDay() + 6) % 7;
    const monday = new Date(d);
    monday.setDate(d.getDate() - dayOffset);
    return Array.from({ length: 7 }, (_, i) => {
      const x = new Date(monday);
      x.setDate(monday.getDate() + i);
      return x;
    });
  }, [cursorDate]);

  const selectedDayEvents = eventsByDate[selectedDateKey] || [];
  const todayKey = new Date().toISOString().slice(0, 10);

  const shiftPeriod = (dir: -1 | 1) => {
    const next = new Date(cursorDate);
    if (viewMode === "month") next.setMonth(next.getMonth() + dir);
    else next.setDate(next.getDate() + dir * 7);
    setCursorDate(next);
  };

  return (
    <div className="space-y-5">
      {/* Header Controls */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-indigo-50 text-indigo-600">
            <CalendarIcon className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              {cursorDate.toLocaleDateString("en-US", { month: "long", year: "numeric" })}
            </h2>
            <p className="text-xs text-slate-500">
              Color-coded Deadlines, Live Classes, Course Sessions, Exams &amp; College Events
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setViewMode("month")}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition ${
                viewMode === "month" ? "bg-white text-slate-900 shadow-sm" : "text-slate-600"
              }`}
            >
              Monthly
            </button>
            <button
              type="button"
              onClick={() => setViewMode("week")}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition ${
                viewMode === "week" ? "bg-white text-slate-900 shadow-sm" : "text-slate-600"
              }`}
            >
              Weekly
            </button>
          </div>

          <div className="inline-flex items-center gap-1">
            <button
              type="button"
              onClick={() => shiftPeriod(-1)}
              className="p-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600"
              aria-label="Previous"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                const now = new Date();
                setCursorDate(now);
                setSelectedDateKey(now.toISOString().slice(0, 10));
              }}
              className="px-3 py-1.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-700"
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => shiftPeriod(1)}
              className="p-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600"
              aria-label="Next"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Category Filter Legend */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setTypeFilter("ALL")}
          className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition ${
            typeFilter === "ALL"
              ? "bg-slate-900 text-white border-slate-900"
              : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
          }`}
        >
          All Events ({events.length})
        </button>
        {(Object.keys(EVENT_COLORS) as CalendarEvent["event_type"][]).map((key) => {
          const cfg = EVENT_COLORS[key];
          const count = events.filter((e) => e.event_type === key).length;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setTypeFilter(key)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition ${
                typeFilter === key ? cfg.badge + " ring-2 ring-offset-1 ring-indigo-300" : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
              }`}
            >
              <span className={`w-2 h-2 rounded-full ${cfg.dot}`} />
              {cfg.label} ({count})
            </button>
          );
        })}
      </div>

      {/* Calendar Grid + Selected Day Agenda */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        <div className="xl:col-span-2 bg-white rounded-2xl border border-slate-200 p-4 shadow-sm">
          <div className="grid grid-cols-7 gap-1 mb-2 text-center">
            {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
              <div key={d} className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 py-1">
                {d}
              </div>
            ))}
          </div>

          {viewMode === "month" ? (
            <div className="grid grid-cols-7 gap-1.5">
              {monthCells.map((cell) => {
                const key = cell.toISOString().slice(0, 10);
                const inMonth = cell.getMonth() === cursorDate.getMonth();
                const dayEvs = eventsByDate[key] || [];
                const isSelected = key === selectedDateKey;
                const isToday = key === todayKey;

                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setSelectedDateKey(key)}
                    className={`min-h-[82px] p-1.5 rounded-xl border text-left flex flex-col justify-between transition ${
                      isSelected
                        ? "border-indigo-600 bg-indigo-50/40 ring-2 ring-indigo-200"
                        : isToday
                        ? "border-indigo-300 bg-slate-50"
                        : "border-slate-100 hover:border-slate-300 bg-white"
                    } ${!inMonth ? "opacity-45" : ""}`}
                  >
                    <span
                      className={`text-xs font-semibold w-6 h-6 rounded-full flex items-center justify-center ${
                        isToday ? "bg-indigo-600 text-white" : "text-slate-700"
                      }`}
                    >
                      {cell.getDate()}
                    </span>
                    <div className="space-y-1 w-full">
                      {dayEvs.slice(0, 2).map((ev) => (
                        <div
                          key={ev.id}
                          className={`text-[10px] font-medium px-1.5 py-0.5 rounded truncate border ${
                            EVENT_COLORS[ev.event_type].badge
                          }`}
                        >
                          {ev.title}
                        </div>
                      ))}
                      {dayEvs.length > 2 && (
                        <div className="text-[10px] font-semibold text-slate-500 pl-1">
                          +{dayEvs.length - 2} more
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-7 gap-2">
              {weekCells.map((cell) => {
                const key = cell.toISOString().slice(0, 10);
                const dayEvs = eventsByDate[key] || [];
                const isSelected = key === selectedDateKey;
                return (
                  <div
                    key={key}
                    onClick={() => setSelectedDateKey(key)}
                    className={`cursor-pointer rounded-xl border p-2.5 min-h-[220px] flex flex-col gap-2 ${
                      isSelected ? "border-indigo-600 bg-indigo-50/30" : "border-slate-200 bg-white"
                    }`}
                  >
                    <div className="flex items-center justify-between border-b border-slate-100 pb-1.5">
                      <span className="text-xs font-bold text-slate-800">
                        {cell.toLocaleDateString("en-US", { weekday: "short", day: "numeric" })}
                      </span>
                      {dayEvs.length > 0 && (
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-indigo-100 text-indigo-700">
                          {dayEvs.length}
                        </span>
                      )}
                    </div>
                    <div className="space-y-1.5">
                      {dayEvs.map((ev) => (
                        <div
                          key={ev.id}
                          className={`p-2 rounded-lg border text-[11px] ${EVENT_COLORS[ev.event_type].badge}`}
                        >
                          <p className="font-semibold line-clamp-2">{ev.title}</p>
                          <p className="opacity-75 mt-0.5">
                            {new Date(ev.start_time).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Selected Day + Upcoming Feed */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-sm flex flex-col gap-4">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Schedule for {new Date(selectedDateKey + "T12:00:00").toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric" })}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {selectedDayEvents.length === 0
                ? "No events on this date — showing all upcoming items below."
                : `${selectedDayEvents.length} scheduled item(s)`}
            </p>
          </div>

          <div className="space-y-3 overflow-y-auto max-h-[460px] pr-1">
            {(selectedDayEvents.length > 0 ? selectedDayEvents : filteredEvents).map((ev) => {
              const cfg = EVENT_COLORS[ev.event_type];
              return (
                <div
                  key={ev.id}
                  className={`rounded-xl border border-slate-200 p-3.5 bg-slate-50/50 ${cfg.cardBorder}`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${cfg.badge}`}>
                      {cfg.label}
                    </span>
                    {ev.is_live && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded-full">
                        <Radio className="w-3 h-3 animate-pulse" />
                        LIVE
                      </span>
                    )}
                  </div>
                  <h4 className="text-sm font-bold text-slate-900">{ev.title}</h4>
                  {ev.course_code && (
                    <p className="text-xs font-medium text-indigo-600 mt-0.5">
                      {ev.course_code} • {ev.course_title}
                    </p>
                  )}
                  <p className="text-xs text-slate-600 mt-1">{ev.description}</p>
                  <div className="mt-2.5 flex flex-wrap items-center gap-3 text-[11px] text-slate-500">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" />
                      {new Date(ev.start_time).toLocaleString([], {
                        month: "short",
                        day: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5" />
                      {ev.location}
                    </span>
                  </div>
                  {ev.course_id && onOpenCourse && (
                    <button
                      type="button"
                      onClick={() => onOpenCourse(ev.course_id!)}
                      className="mt-2.5 text-xs font-semibold text-indigo-600 hover:text-indigo-700"
                    >
                      Open Course Workspace →
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
