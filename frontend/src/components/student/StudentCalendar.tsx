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
    badge: "bg-rose-500/15 text-rose-700 dark:text-rose-200 border-rose-500/35",
    dot: "bg-rose-500 dark:bg-rose-400",
    cardBorder: "border-l-4 border-l-rose-500 dark:border-l-rose-400",
  },
  COURSE_SESSION: {
    label: "Course Session",
    badge: "bg-[#4B64BF]/20 text-[#3B52A8] dark:bg-[#A3A3A3]/15 dark:text-[#A3A3A3] border-[#4B64BF]/35 dark:border-[#A3A3A3]/30",
    dot: "bg-[#4B64BF] dark:bg-[#A3A3A3]",
    cardBorder: "border-l-4 border-l-[#4B64BF] dark:border-l-[#A3A3A3]",
  },
  LIVE_CLASS: {
    label: "Live Class",
    badge: "bg-[#02EEFF]/15 text-[#0E7490] dark:bg-white/10 dark:text-white border-[#0891B2]/40 dark:border-[#A3A3A3]/40",
    dot: "bg-[#0891B2] dark:bg-white",
    cardBorder: "border-l-4 border-l-[#0891B2] dark:border-l-white",
  },
  EXAM: {
    label: "Exam",
    badge: "bg-amber-500/15 text-amber-800 dark:text-amber-200 border-amber-500/35",
    dot: "bg-amber-500 dark:bg-amber-400",
    cardBorder: "border-l-4 border-l-amber-500 dark:border-l-amber-400",
  },
  COLLEGE_EVENT: {
    label: "College Event",
    badge: "bg-emerald-500/15 text-emerald-800 dark:text-emerald-200 border-emerald-500/35",
    dot: "bg-emerald-500 dark:bg-emerald-400",
    cardBorder: "border-l-4 border-l-emerald-500 dark:border-l-emerald-400",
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
    const startOffset = (first.getDay() + 6) % 7;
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
      <div className="orbital-glass rounded-3xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-2xl bg-[#02EEFF]/15 dark:bg-[#171717] border border-[#0891B2]/35 dark:border-[#A3A3A3]/30 text-[#0891B2] dark:text-white">
            <CalendarIcon className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold font-playfair text-slate-900 dark:text-white">
              {cursorDate.toLocaleDateString("en-US", { month: "long", year: "numeric" })}
            </h2>
            <p className="text-xs text-slate-600 dark:text-[#A3A3A3]">
              Color-coded Deadlines, Live Classes, Course Sessions, Exams &amp; College Events
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="orbital-inset inline-flex rounded-xl p-1">
            <button
              type="button"
              onClick={() => setViewMode("month")}
              className={`cursor-pointer px-3 py-1.5 text-xs font-semibold rounded-lg transition ${
                viewMode === "month"
                  ? "bg-[#02EEFF]/25 text-[#0E7490] dark:bg-[#A3A3A3] dark:text-[#0A0A0A]"
                  : "text-slate-600 dark:text-[#A3A3A3]"
              }`}
            >
              Monthly
            </button>
            <button
              type="button"
              onClick={() => setViewMode("week")}
              className={`cursor-pointer px-3 py-1.5 text-xs font-semibold rounded-lg transition ${
                viewMode === "week"
                  ? "bg-[#02EEFF]/25 text-[#0E7490] dark:bg-[#A3A3A3] dark:text-[#0A0A0A]"
                  : "text-slate-600 dark:text-[#A3A3A3]"
              }`}
            >
              Weekly
            </button>
          </div>

          <div className="inline-flex items-center gap-1">
            <button
              type="button"
              onClick={() => shiftPeriod(-1)}
              className="cursor-pointer p-2 rounded-xl orbital-inset text-slate-700 dark:text-[#A3A3A3] hover:border-[#0891B2] dark:hover:border-[#A3A3A3] dark:hover:text-white"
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
              className="cursor-pointer px-3 py-1.5 rounded-xl orbital-inset text-xs font-semibold text-slate-800 dark:text-white"
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => shiftPeriod(1)}
              className="cursor-pointer p-2 rounded-xl orbital-inset text-slate-700 dark:text-[#A3A3A3] hover:border-[#0891B2] dark:hover:border-[#A3A3A3] dark:hover:text-white"
              aria-label="Next"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setTypeFilter("ALL")}
          className={`cursor-pointer px-3 py-1.5 rounded-full text-xs font-semibold border transition ${
            typeFilter === "ALL"
              ? "bg-[#02EEFF] text-[#070B19] border-[#02EEFF] dark:bg-[#A3A3A3] dark:text-[#0A0A0A] dark:border-[#A3A3A3]"
              : "orbital-inset text-slate-700 dark:text-[#A3A3A3]"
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
              className={`cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition ${
                typeFilter === key
                  ? `${cfg.badge} ring-2 ring-[#02EEFF]/45 dark:ring-[#A3A3A3]/45`
                  : "orbital-inset text-slate-700 dark:text-[#A3A3A3]"
              }`}
            >
              <span className={`w-2 h-2 rounded-full ${cfg.dot}`} />
              {cfg.label} ({count})
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        <div className="xl:col-span-2 orbital-glass rounded-3xl p-4 sm:p-5">
          <div className="grid grid-cols-7 gap-1 mb-2 text-center">
            {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d) => (
              <div key={d} className="text-[11px] font-semibold uppercase tracking-wider text-[#3B52A8] dark:text-[#A3A3A3] py-1">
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
                    className={`cursor-pointer min-h-[82px] p-1.5 rounded-xl border text-left flex flex-col justify-between transition ${
                      isSelected
                        ? "border-[#0891B2] dark:border-white bg-[#02EEFF]/10 dark:bg-[#A3A3A3]/15 ring-1 ring-[#02EEFF]/40 dark:ring-[#A3A3A3]/50"
                        : isToday
                        ? "border-[#4B64BF]/60 dark:border-[#A3A3A3]/55 bg-[#4B64BF]/15 dark:bg-[#171717]"
                        : "orbital-inset hover:border-[#4B64BF]/50 dark:hover:border-[#A3A3A3]/45"
                    } ${!inMonth ? "opacity-45" : ""}`}
                  >
                    <span
                      className={`text-xs font-semibold w-6 h-6 rounded-full flex items-center justify-center ${
                        isToday ? "bg-[#02EEFF] text-[#070B19] dark:bg-white dark:text-[#0A0A0A]" : "text-slate-800 dark:text-[#E5E5E5]"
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
                        <div className="text-[10px] font-semibold text-[#3B52A8] dark:text-[#A3A3A3] pl-1">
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
                      isSelected ? "border-[#0891B2] dark:border-white bg-[#02EEFF]/10 dark:bg-[#A3A3A3]/15" : "orbital-inset"
                    }`}
                  >
                    <div className="flex items-center justify-between border-b border-slate-300/40 dark:border-[#A3A3A3]/20 pb-1.5">
                      <span className="text-xs font-bold text-slate-900 dark:text-white">
                        {cell.toLocaleDateString("en-US", { weekday: "short", day: "numeric" })}
                      </span>
                      {dayEvs.length > 0 && (
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-[#02EEFF]/20 text-[#0E7490] dark:bg-[#A3A3A3]/25 dark:text-white">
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
                          <p className="opacity-80 mt-0.5">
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

        <div className="orbital-glass rounded-3xl p-5 flex flex-col gap-4">
          <div>
            <h3 className="text-sm font-bold font-playfair text-slate-900 dark:text-white">
              Schedule for{" "}
              {new Date(selectedDateKey + "T12:00:00").toLocaleDateString("en-US", {
                weekday: "long",
                month: "short",
                day: "numeric",
              })}
            </h3>
            <p className="text-xs text-slate-600 dark:text-[#A3A3A3] mt-0.5">
              {selectedDayEvents.length === 0
                ? "No events on this date — showing all upcoming items below."
                : `${selectedDayEvents.length} scheduled item(s)`}
            </p>
          </div>

          <div className="space-y-3 overflow-y-auto max-h-[460px] pr-1">
            {(selectedDayEvents.length > 0 ? selectedDayEvents : filteredEvents).map((ev) => {
              const cfg = EVENT_COLORS[ev.event_type];
              return (
                <div key={ev.id} className={`orbital-inset rounded-2xl p-3.5 ${cfg.cardBorder}`}>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${cfg.badge}`}>
                      {cfg.label}
                    </span>
                    {ev.is_live && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#0E7490] dark:text-white bg-[#02EEFF]/15 dark:bg-[#A3A3A3]/20 border border-[#02EEFF]/35 dark:border-[#A3A3A3]/40 px-2 py-0.5 rounded-full">
                        <Radio className="w-3 h-3" />
                        LIVE
                      </span>
                    )}
                  </div>
                  <h4 className="text-sm font-bold text-slate-900 dark:text-white">{ev.title}</h4>
                  {ev.course_code && (
                    <p className="text-xs font-medium text-[#3B52A8] dark:text-[#A3A3A3] mt-0.5">
                      {ev.course_code} • {ev.course_title}
                    </p>
                  )}
                  <p className="text-xs text-slate-600 dark:text-[#A3A3A3] mt-1">{ev.description}</p>
                  <div className="mt-2.5 flex flex-wrap items-center gap-3 text-[11px] text-slate-500 dark:text-[#A3A3A3]">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-[#0891B2] dark:text-white" />
                      {new Date(ev.start_time).toLocaleString([], {
                        month: "short",
                        day: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-[#4B64BF] dark:text-[#A3A3A3]" />
                      {ev.location}
                    </span>
                  </div>
                  {ev.course_id && onOpenCourse && (
                    <button
                      type="button"
                      onClick={() => onOpenCourse(ev.course_id!)}
                      className="cursor-pointer mt-2.5 text-xs font-semibold text-[#0891B2] dark:text-white hover:opacity-80"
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
