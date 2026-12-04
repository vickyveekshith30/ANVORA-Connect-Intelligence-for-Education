"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  CheckCircle2,
  Globe,
  MessageSquareHeart,
  PhoneCall,
  ShieldCheck,
  Sparkles,
  AlertTriangle,
} from "lucide-react";
import { apiRequest } from "@/lib/api";
import type { ParentAckCard } from "@/lib/types";

function ParentAckContent() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token") || "demo-ack-token-aarav";

  const [card, setCard] = useState<ParentAckCard | null>(null);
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
    apiRequest<ParentAckCard>(`/api/v1/parent-ack/${encodeURIComponent(token)}`, { skipAuth: true })
      .then((data) => {
        if (!active) return;
        setCard(data);
        setFeedbackNote(data.parent_feedback_note || "");
        setCallbackRequested(data.callback_requested);
      })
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
      const res = await apiRequest<{
        status: "ACKNOWLEDGED";
        acknowledged_at: string;
        parent_feedback_note: string | null;
        callback_requested: boolean;
      }>(`/api/v1/parent-ack/${encodeURIComponent(token)}`, {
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
      <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
        <div className="bg-white rounded-3xl p-8 shadow-sm border border-slate-200 max-w-md w-full text-center space-y-3">
          <div className="h-10 w-10 mx-auto rounded-full border-2 border-indigo-600 border-t-transparent animate-spin" />
          <p className="text-sm font-medium text-slate-600">Opening secure parent message...</p>
        </div>
      </div>
    );
  }

  if (error || !card) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
        <div className="bg-white rounded-3xl p-8 shadow-lg border border-rose-200 max-w-md w-full text-center space-y-4">
          <AlertTriangle className="w-10 h-10 text-rose-500 mx-auto" />
          <h1 className="text-lg font-bold text-slate-900">Link Invalid or Expired</h1>
          <p className="text-sm text-slate-600">{error || "We could not verify this magic acknowledgment token."}</p>
          <Link
            href="/login"
            className="inline-flex items-center justify-center px-4 py-2.5 rounded-xl bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700"
          >
            Back to CampusPulse AI
          </Link>
        </div>
      </div>
    );
  }

  const languageLabel =
    card.language === "kn" ? "ಕನ್ನಡ (Kannada)" : card.language === "hi" ? "हिन्दी (Hindi)" : "English";

  return (
    <div className="min-h-screen bg-gradient-to-b from-indigo-950 via-slate-900 to-slate-100 py-8 px-4">
      <div className="max-w-xl mx-auto space-y-5">
        {/* Institutional Header */}
        <div className="text-center text-white space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/20 text-xs font-semibold">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-300" />
            Passwordless Parent Magic Link • No Login Required
          </div>
          <h1 className="text-2xl font-bold tracking-tight">Alvas Institute of Engineering &amp; Technology</h1>
          <p className="text-xs text-indigo-200">
            CampusPulse AI Parent Connect • Verified Faculty-Approved Academic Communication
          </p>
        </div>

        {/* Main Parent Message Card */}
        <div className="bg-white rounded-3xl shadow-xl border border-slate-200 overflow-hidden">
          {/* Student Context Strip */}
          <div className="bg-indigo-50/80 border-b border-indigo-100 px-6 py-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
                {card.communication_type.replaceAll("_", " ")}
              </p>
              <h2 className="text-base font-bold text-slate-900 mt-0.5">
                Student: {card.student_name} ({card.usn})
              </h2>
              <p className="text-xs text-slate-600">
                {card.department} • Sem {card.semester} Sec {card.section}
              </p>
            </div>
            <span
              className={`px-3 py-1 rounded-full text-xs font-bold border ${
                card.status === "ACKNOWLEDGED"
                  ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                  : "bg-amber-50 text-amber-700 border-amber-200"
              }`}
            >
              {card.status === "ACKNOWLEDGED" ? "Receipt Acknowledged" : "Awaiting Parent Receipt"}
            </span>
          </div>

          <div className="p-6 space-y-5">
            {/* Bilingual Language Toggle */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                <Globe className="w-4 h-4 text-indigo-600" />
                <span>Preferred Language: {languageLabel}</span>
              </div>
              {card.language !== "en" && (
                <div className="inline-flex rounded-xl bg-slate-100 p-1">
                  <button
                    type="button"
                    onClick={() => setShowLocalLang(true)}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold transition ${
                      showLocalLang ? "bg-white text-indigo-700 shadow-sm" : "text-slate-600"
                    }`}
                  >
                    {card.language === "kn" ? "ಕನ್ನಡ" : "हिन्दी"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowLocalLang(false)}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold transition ${
                      !showLocalLang ? "bg-white text-indigo-700 shadow-sm" : "text-slate-600"
                    }`}
                  >
                    English
                  </button>
                </div>
              )}
            </div>

            {/* Message Bubble */}
            <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 space-y-3">
              <p className="text-sm leading-relaxed text-slate-900 font-medium">
                {showLocalLang && card.language !== "en" ? card.message_local : card.message_en}
              </p>
              {card.language !== "en" && (
                <div className="pt-3 border-t border-slate-200">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                    {showLocalLang ? "English Translation" : "Regional Language Version"}
                  </p>
                  <p className="text-xs leading-relaxed text-slate-600">
                    {showLocalLang ? card.message_en : card.message_local}
                  </p>
                </div>
              )}
            </div>

            {card.status === "ACKNOWLEDGED" && !justSubmitted && (
              <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                <div className="text-xs text-emerald-900 space-y-1">
                  <p className="font-bold">
                    Thank you! Receipt acknowledged on{" "}
                    {card.acknowledged_at ? new Date(card.acknowledged_at).toLocaleString() : "record"}.
                  </p>
                  {card.parent_feedback_note && <p>Your note: &ldquo;{card.parent_feedback_note}&rdquo;</p>}
                  {card.callback_requested && (
                    <p className="font-semibold text-emerald-800">Faculty callback request has been logged.</p>
                  )}
                </div>
              </div>
            )}

            {justSubmitted && (
              <div className="rounded-2xl bg-emerald-50 border border-emerald-200 p-4 flex items-start gap-3">
                <Sparkles className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                <div className="text-xs text-emerald-900 space-y-1">
                  <p className="font-bold">Acknowledgment Recorded!</p>
                  <p>
                    The department advisor and administration have received your confirmation
                    {callbackRequested ? " along with your callback request." : "."}
                  </p>
                </div>
              </div>
            )}

            {/* Parent Response Form */}
            <form onSubmit={handleAcknowledge} className="space-y-4">
              <div>
                <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-1.5">
                  <MessageSquareHeart className="w-3.5 h-3.5 text-indigo-600" />
                  Optional Note to Faculty / Department (No login required)
                </label>
                <textarea
                  rows={3}
                  value={feedbackNote}
                  onChange={(e) => setFeedbackNote(e.target.value)}
                  placeholder="E.g., I have spoken with my ward and will ensure submission tonight. Please call after 5 PM."
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <label className="flex items-center gap-2.5 cursor-pointer select-none rounded-xl border border-slate-200 px-3.5 py-2.5 hover:bg-slate-50">
                <input
                  type="checkbox"
                  checked={callbackRequested}
                  onChange={(e) => setCallbackRequested(e.target.checked)}
                  className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                />
                <PhoneCall className="w-4 h-4 text-indigo-600" />
                <span className="text-xs font-medium text-slate-800">
                  Request a phone callback from the course faculty / advisor
                </span>
              </label>

              <button
                type="submit"
                disabled={submitting}
                className="w-full rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-3 text-sm transition shadow-lg shadow-emerald-600/20 flex items-center justify-center gap-2 disabled:opacity-60"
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
          <Link href="/login" className="text-xs font-medium text-slate-500 hover:text-indigo-600">
            Staff or Student? Go to Institutional Portal Login →
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function ParentAckPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-slate-100 flex items-center justify-center">
          <div className="h-8 w-8 rounded-full border-2 border-indigo-600 border-t-transparent animate-spin" />
        </div>
      }
    >
      <ParentAckContent />
    </Suspense>
  );
}
