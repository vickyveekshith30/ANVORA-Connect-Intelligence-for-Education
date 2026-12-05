"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  CheckCircle2,
  Globe,
  MessageSquareHeart,
  PhoneCall,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { ThemeToggle } from "@/components/ThemeToggle";
import { ProSignInAnimation } from "@/components/ui/pro-sign-in-animation";
import { apiRequest } from "@/lib/api";
import type { MonthlySmsReport, ParentAckCard } from "@/lib/types";

function mapMonthlyReportToCard(report: MonthlySmsReport): ParentAckCard {
  return {
    id: report.token,
    student_name: report.student.name,
    usn: report.student.usn,
    department: report.student.department || "Computer Science & Engineering",
    semester: Number(report.student.semester) || 5,
    section: report.student.section || "A",
    parent_name: report.parent.name,
    communication_type: `MONTHLY_SMS_REPORT (${report.month_label})`,
    channel: "SMS",
    language: "en",
    message_en: `${report.month_label} Academic Report for ${report.student.name} (${report.student.usn}): Overall Attendance ${report.metrics.overall_attendance_pct}%, Overall Grade ${report.metrics.overall_grade} (${report.metrics.risk_level} Risk). ${report.performance_remarks}`,
    message_local: report.performance_remarks,
    status: report.acknowledged ? "ACKNOWLEDGED" : "SENT",
    sent_at: report.generated_at,
    acknowledged_at: report.acknowledged_at ?? null,
    parent_feedback_note: report.parent_feedback_note ?? null,
    callback_requested: Boolean(report.callback_requested),
  };
}

function ParentAckContent() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token") || "demo-ack-token-aarav";

  const [card, setCard] = useState<ParentAckCard | null>(null);
  const [monthlyReport, setMonthlyReport] = useState<MonthlySmsReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showLocalLang, setShowLocalLang] = useState(true);
  const [feedbackNote, setFeedbackNote] = useState("");
  const [callbackRequested, setCallbackRequested] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [justSubmitted, setJustSubmitted] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    setMonthlyReport(null);

    const loadCard = async () => {
      if (token.startsWith("rpt-")) {
        const rpt = await apiRequest<MonthlySmsReport>(`/api/parent/report/${encodeURIComponent(token)}`, {
          skipAuth: true,
        });
        if (!active) return;
        setMonthlyReport(rpt);
        setCard(mapMonthlyReportToCard(rpt));
        setFeedbackNote(rpt.parent_feedback_note || "");
        setCallbackRequested(Boolean(rpt.callback_requested));
        return;
      }
      const data = await apiRequest<ParentAckCard>(`/api/v1/parent-ack/${encodeURIComponent(token)}`, {
        skipAuth: true,
      });
      if (!active) return;
      setCard(data);
      setFeedbackNote(data.parent_feedback_note || "");
      setCallbackRequested(data.callback_requested);
    };

    loadCard()
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "Could not load parent update");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [token]);

  const handleAcknowledge = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const ackEndpoint = token.startsWith("rpt-")
        ? `/api/parent/report/${encodeURIComponent(token)}`
        : `/api/v1/parent-ack/${encodeURIComponent(token)}`;
      const res = await apiRequest<{
        status: "ACKNOWLEDGED";
        acknowledged_at: string;
        parent_feedback_note: string | null;
        callback_requested: boolean;
      }>(ackEndpoint, {
        method: "POST",
        skipAuth: true,
        body: JSON.stringify({
          parent_feedback_note: feedbackNote.trim() || null,
          callback_requested: callbackRequested,
        }),
      });
      setCard((prev) =>
        prev
          ? {
            ...prev,
            status: res.status,
            acknowledged_at: res.acknowledged_at,
            parent_feedback_note: res.parent_feedback_note,
            callback_requested: res.callback_requested,
          }
          : prev
      );
      setJustSubmitted(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to submit acknowledgment");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <ProSignInAnimation variant="portal" className="flex items-center justify-center p-4">
        <div className="orbital-glass rounded-3xl p-8 max-w-md w-full text-center space-y-3">
          <div className="h-10 w-10 mx-auto rounded-full border-2 border-[#0891B2] dark:border-[#A3A3A3] border-t-transparent animate-spin" />
          <p className="text-sm font-medium text-slate-700 dark:text-[#A3A3A3]">Opening secure parent message...</p>
        </div>
      </ProSignInAnimation>
    );
  }

  if (error || !card) {
    return (
      <ProSignInAnimation variant="portal" className="flex items-center justify-center p-4">
        <div className="orbital-glass rounded-3xl p-8 border-rose-500/40 max-w-md w-full text-center space-y-4">
          <AlertTriangle className="w-10 h-10 text-rose-600 dark:text-rose-300 mx-auto" />
          <h1 className="text-lg font-bold font-playfair text-slate-900 dark:text-white">Link Invalid or Expired</h1>
          <p className="text-sm text-slate-600 dark:text-[#A3A3A3]">
            {error || "We could not verify this magic acknowledgment token."}
          </p>
          <Link
            href="/login"
            className="inline-flex items-center justify-center px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#02EEFF] to-[#7FA0FF] dark:from-white dark:to-[#A3A3A3] text-[#070B19] dark:text-[#0A0A0A] text-xs font-extrabold"
          >
            Back to ANVORA
          </Link>
        </div>
      </ProSignInAnimation>
    );
  }

  const languageLabel =
    card.language === "kn" ? "ಕನ್ನಡ (Kannada)" : card.language === "hi" ? "हिन्दी (Hindi)" : "English";

  return (
    <ProSignInAnimation variant="portal" className="py-8 px-4">
      <div className="max-w-xl mx-auto space-y-5">
        <div className="flex justify-end">
          <ThemeToggle />
        </div>

        {/* Institutional Header */}
        <div className="text-center space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#02EEFF]/15 dark:bg-[#171717] border border-[#0891B2]/35 dark:border-[#A3A3A3]/30 text-[#0E7490] dark:text-[#A3A3A3] text-xs font-semibold">
            <ShieldCheck className="w-3.5 h-3.5" />
            Passwordless Parent Magic Link • No Login Required
          </div>
          <h1 className="text-2xl font-bold font-playfair tracking-tight bg-gradient-to-r from-[#0891B2] via-[#4B64BF] to-[#0B1024] dark:from-white dark:via-[#E5E5E5] dark:to-[#A3A3A3] bg-clip-text text-transparent">
            Alvas Institute of Engineering &amp; Technology
          </h1>
          <p className="text-xs text-slate-600 dark:text-[#A3A3A3]">
            ANVORA - Connect Intelligent for Education • Verified Faculty-Approved Parent Connect
          </p>
        </div>

        {/* Main Parent Message Card */}
        <div className="orbital-glass rounded-3xl overflow-hidden">
          <div className="orbital-inset border-t-0 border-l-0 border-r-0 px-6 py-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[#0891B2] dark:text-[#A3A3A3]">
                {card.communication_type.replaceAll("_", " ")}
              </p>
              <h2 className="text-base font-bold font-playfair text-slate-900 dark:text-white mt-0.5">
                Student: {card.student_name} ({card.usn})
              </h2>
              <p className="text-xs text-slate-600 dark:text-[#A3A3A3]">
                {card.department} • Sem {card.semester} Sec {card.section}
              </p>
            </div>
            <span
              className={`px-3 py-1 rounded-full text-xs font-bold border ${card.status === "ACKNOWLEDGED"
                  ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-200 border-emerald-500/35"
                  : "bg-amber-500/15 text-amber-800 dark:text-amber-200 border-amber-500/35"
                }`}
            >
              {card.status === "ACKNOWLEDGED" ? "Receipt Acknowledged" : "Awaiting Parent Receipt"}
            </span>
          </div>

          <div className="p-6 space-y-5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-[#A3A3A3]">
                <Globe className="w-4 h-4 text-[#0891B2] dark:text-white" />
                <span>Preferred Language: {languageLabel}</span>
              </div>
              {card.language !== "en" && (
                <div className="orbital-inset inline-flex rounded-xl p-1">
                  <button
                    type="button"
                    onClick={() => setShowLocalLang(true)}
                    className={`cursor-pointer px-3 py-1 rounded-lg text-xs font-semibold transition ${showLocalLang
                        ? "bg-[#02EEFF]/20 text-[#0E7490] dark:bg-[#A3A3A3] dark:text-[#0A0A0A]"
                        : "text-slate-600 dark:text-[#A3A3A3]"
                      }`}
                  >
                    {card.language === "kn" ? "ಕನ್ನಡ" : "हिन्दी"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowLocalLang(false)}
                    className={`cursor-pointer px-3 py-1 rounded-lg text-xs font-semibold transition ${!showLocalLang
                        ? "bg-[#02EEFF]/20 text-[#0E7490] dark:bg-[#A3A3A3] dark:text-[#0A0A0A]"
                        : "text-slate-600 dark:text-[#A3A3A3]"
                      }`}
                  >
                    English
                  </button>
                </div>
              )}
            </div>

            {monthlyReport && (
              <div className="grid grid-cols-3 gap-2.5">
                <div className="orbital-inset rounded-xl p-3">
                  <p className="text-[11px] text-slate-500 dark:text-[#A3A3A3]">Attendance</p>
                  <p className="text-base font-extrabold text-slate-900 dark:text-white mt-0.5">
                    {monthlyReport.metrics.overall_attendance_pct}%
                  </p>
                </div>
                <div className="orbital-inset rounded-xl p-3">
                  <p className="text-[11px] text-slate-500 dark:text-[#A3A3A3]">Overall Grade</p>
                  <p className="text-base font-extrabold text-[#0891B2] dark:text-white mt-0.5">
                    {monthlyReport.metrics.overall_grade}
                  </p>
                </div>
                <div className="orbital-inset rounded-xl p-3">
                  <p className="text-[11px] text-slate-500 dark:text-[#A3A3A3]">Risk Status</p>
                  <p
                    className={`text-base font-extrabold mt-0.5 ${
                      monthlyReport.metrics.risk_level === "HIGH"
                        ? "text-rose-600 dark:text-rose-300"
                        : "text-emerald-700 dark:text-emerald-300"
                    }`}
                  >
                    {monthlyReport.metrics.risk_level}
                  </p>
                </div>
              </div>
            )}

            <div className="orbital-inset rounded-2xl p-4 space-y-3">
              <p className="text-sm leading-relaxed text-slate-900 dark:text-white font-medium">
                {showLocalLang && card.language !== "en" ? card.message_local : card.message_en}
              </p>
              {card.language !== "en" && (
                <div className="pt-3 border-t border-slate-300/40 dark:border-[#A3A3A3]/20">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#3B52A8] dark:text-[#A3A3A3] mb-1">
                    {showLocalLang ? "English Translation" : "Regional Language Version"}
                  </p>
                  <p className="text-xs leading-relaxed text-slate-600 dark:text-[#E5E5E5]">
                    {showLocalLang ? card.message_en : card.message_local}
                  </p>
                </div>
              )}
            </div>

            {card.status === "ACKNOWLEDGED" && !justSubmitted && (
              <div className="rounded-2xl bg-emerald-500/15 border border-emerald-500/35 p-4 flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 text-emerald-700 dark:text-emerald-300 shrink-0 mt-0.5" />
                <div className="text-xs text-emerald-900 dark:text-emerald-100 space-y-1">
                  <p className="font-bold">
                    Thank you! Receipt acknowledged on{" "}
                    {card.acknowledged_at ? new Date(card.acknowledged_at).toLocaleString() : "record"}.
                  </p>
                  {card.parent_feedback_note && <p>Your note: &ldquo;{card.parent_feedback_note}&rdquo;</p>}
                  {card.callback_requested && (
                    <p className="font-semibold text-emerald-800 dark:text-emerald-200">
                      Faculty callback request has been logged.
                    </p>
                  )}
                </div>
              </div>
            )}

            {justSubmitted && (
              <div className="rounded-2xl bg-emerald-500/15 border border-emerald-500/35 p-4 flex items-start gap-3">
                <Sparkles className="w-5 h-5 text-emerald-700 dark:text-emerald-300 shrink-0 mt-0.5" />
                <div className="text-xs text-emerald-900 dark:text-emerald-100 space-y-1">
                  <p className="font-bold">Acknowledgment Recorded!</p>
                  <p>
                    The department advisor and administration have received your confirmation
                    {callbackRequested ? " along with your callback request." : "."}
                  </p>
                </div>
              </div>
            )}

            <form onSubmit={handleAcknowledge} className="space-y-4">
              <div>
                <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-[#A3A3A3] mb-1.5">
                  <MessageSquareHeart className="w-3.5 h-3.5 text-[#0891B2] dark:text-white" />
                  Optional Note to Faculty / Department (No login required)
                </label>
                <textarea
                  rows={3}
                  value={feedbackNote}
                  onChange={(e) => setFeedbackNote(e.target.value)}
                  placeholder="E.g., I have spoken with my ward and will ensure submission tonight. Please call after 5 PM."
                  className="orbital-input w-full rounded-xl px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#02EEFF]/40 dark:focus:ring-[#A3A3A3]/40"
                />
              </div>

              <label className="orbital-inset flex items-center gap-2.5 cursor-pointer select-none rounded-xl px-3.5 py-2.5 hover:border-[#0891B2] dark:hover:border-[#A3A3A3]/60">
                <input
                  type="checkbox"
                  checked={callbackRequested}
                  onChange={(e) => setCallbackRequested(e.target.checked)}
                  className="rounded border-slate-400 dark:border-[#A3A3A3]/40 text-[#0891B2] dark:text-white focus:ring-[#02EEFF] dark:focus:ring-[#A3A3A3]"
                />
                <PhoneCall className="w-4 h-4 text-[#0891B2] dark:text-[#A3A3A3]" />
                <span className="text-xs font-medium text-slate-800 dark:text-[#E5E5E5]">
                  Request a phone callback from the course faculty / advisor
                </span>
              </label>

              <button
                type="submit"
                disabled={submitting}
                className="cursor-pointer w-full rounded-2xl bg-gradient-to-r from-[#02EEFF] via-[#7FA0FF] to-[#4B64BF] dark:from-white dark:via-[#D4D4D4] dark:to-[#A3A3A3] hover:brightness-110 text-[#070B19] dark:text-[#0A0A0A] font-extrabold py-3 text-sm transition flex items-center justify-center gap-2 disabled:opacity-60"
              >
                <CheckCircle2 className="w-4 h-4" />
                {submitting
                  ? "Recording Receipt..."
                  : card.status === "ACKNOWLEDGED"
                    ? "Update Acknowledgment / Note"
                    : "Acknowledge Receipt"}
              </button>
            </form>
          </div>
        </div>

        <div className="text-center">
          <Link href="/login" className="text-xs font-medium text-[#3B52A8] dark:text-[#A3A3A3] hover:opacity-80">
            Staff or Student? Go to Institutional Portal Login →
          </Link>
        </div>
      </div>
    </ProSignInAnimation>
  );
}

export default function ParentAckPage() {
  return (
    <Suspense
      fallback={
        <ProSignInAnimation variant="portal" className="flex items-center justify-center">
          <div className="h-8 w-8 rounded-full border-2 border-[#0891B2] dark:border-[#A3A3A3] border-t-transparent animate-spin" />
        </ProSignInAnimation>
      }
    >
      <ParentAckContent />
    </Suspense>
  );
}
