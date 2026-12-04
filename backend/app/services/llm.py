from __future__ import annotations

import json
import logging
from typing import Any

from app.config import get_settings

logger = logging.getLogger(__name__)


def _try_gemini_json(prompt: str) -> dict[str, Any] | None:
    settings = get_settings()
    if not settings.gemini_api_key:
        return None
    try:
        from google import genai
        from google.genai import types

        client = genai.Client(api_key=settings.gemini_api_key)
        response = client.models.generate_content(
            model=settings.gemini_model,
            contents=prompt,
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                temperature=0.3,
            ),
        )
        text = (response.text or "").strip()
        if not text:
            return None
        return json.loads(text)
    except Exception as exc:
        logger.warning("Gemini API fallback engaged (%s): %s", type(exc).__name__, exc)
        return None


def generate_bilingual_intervention_draft(
    student_name: str,
    usn: str,
    parent_name: str,
    preferred_language: str,
    risk_level: str,
    signals: list[str],
    course_summary: str,
    faculty_name: str,
) -> dict[str, str]:
    prompt = (
        "You are an empathetic academic intervention assistant for Alvas Institute of Engineering & Technology.\n"
        f"Draft a concise, supportive parent outreach alert for student {student_name} ({usn}), parent {parent_name}.\n"
        f"Risk level: {risk_level}. Faculty contact: {faculty_name}. Context: {course_summary}.\n"
        f"Risk signals: {'; '.join(signals)}.\n"
        f"Target local language code: '{preferred_language}' (en=English, kn=Kannada script, hi=Hindi Devanagari script).\n"
        'Return strict JSON: {"message_en": "...", "message_local": "..."}'
    )
    ai_res = _try_gemini_json(prompt)
    if ai_res and ai_res.get("message_en"):
        return {
            "message_en": str(ai_res["message_en"]),
            "message_local": str(ai_res.get("message_local") or ai_res["message_en"]),
            "mode": "gemini",
        }

    # Deterministic bilingual fallback
    signals_txt = "; ".join(signals[:3]) if signals else "recent attendance and academic metrics"
    msg_en = (
        f"Dear {parent_name}, warm greetings from Alvas Institute CSE Dept. We would like to share a priority update regarding "
        f"{student_name} ({usn}). Our Academic Intervention Assistant flagged {risk_level} risk due to: {signals_txt}. "
        f"{course_summary} Please connect with {faculty_name} or acknowledge this update to coordinate support."
    )
    if preferred_language == "kn":
        msg_local = (
            f"ಆತ್ಮೀಯ {parent_name} ಅವರಿಗೆ, ಆಳ್ವಾಸ್ ಇನ್‌ಸ್ಟಿಟ್ಯೂಟ್ CSE ವಿಭಾಗದಿಂದ ನಮಸ್ಕಾರಗಳು. "
            f"{student_name} ({usn}) ಅವರ ಶೈಕ್ಷಣಿಕ ಪ್ರಗತಿಯ ಕುರಿತು ತುರ್ತು ಮಾಹಿತಿ: {signals_txt}. "
            f"ವಿದ್ಯಾರ್ಥಿಯ ಹಾಜರಾತಿ ಮತ್ತು ಅಸೈನ್‌ಮೆಂಟ್ ಪ್ರಗತಿಗೆ ಬೆಂಬಲ ನೀಡಲು ದಯವಿಟ್ಟು {faculty_name} ಅವರನ್ನು ಸಂಪರ್ಕಿಸಿ ಮತ್ತು ಈ ಸಂದೇಶವನ್ನು ದೃಢೀಕರಿಸಿ."
        )
    elif preferred_language == "hi":
        msg_local = (
            f"प्रिय {parent_name}, आल्वास इंस्टीट्यूट CSE विभाग की ओर से नमस्कार। "
            f"{student_name} ({usn}) की शैक्षणिक प्रगति के संबंध में महत्वपूर्ण सूचना: {signals_txt}। "
            f"छात्र की उपस्थिति और असाइनमेंट प्रगति में सहयोग के लिए कृपया {faculty_name} से संपर्क करें और इस संदेश की पुष्टि करें।"
        )
    else:
        msg_local = msg_en

    return {"message_en": msg_en, "message_local": msg_local, "mode": "deterministic_fallback"}


def generate_bilingual_monthly_digest(
    student_name: str,
    usn: str,
    parent_name: str,
    preferred_language: str,
    avg_attendance: float,
    avg_completion: float,
    gpa: float,
    behavior_highlights: str,
) -> dict[str, str]:
    prompt = (
        "Draft a holistic monthly academic digest for a college parent.\n"
        f"Student: {student_name} ({usn}), Parent: {parent_name}, Avg Attendance: {avg_attendance}%, "
        f"Assignment Completion: {avg_completion}%, GPA: {gpa}, Behavior Remarks: {behavior_highlights}.\n"
        f"Preferred language: '{preferred_language}' (en, kn=Kannada script, hi=Hindi Devanagari script).\n"
        'Return strict JSON: {"message_en": "...", "message_local": "..."}'
    )
    ai_res = _try_gemini_json(prompt)
    if ai_res and ai_res.get("message_en"):
        return {
            "message_en": str(ai_res["message_en"]),
            "message_local": str(ai_res.get("message_local") or ai_res["message_en"]),
            "mode": "gemini",
        }

    msg_en = (
        f"Dear {parent_name}, here is {student_name}'s ({usn}) Monthly Holistic Digest: "
        f"Average Attendance: {avg_attendance:.1f}%, Assignment Completion: {avg_completion:.1f}%, Current GPA: {gpa:.2f}. "
        f"Faculty Remarks: {behavior_highlights}."
    )
    if preferred_language == "kn":
        msg_local = (
            f"ಆತ್ಮೀಯ {parent_name} ಅವರಿಗೆ, {student_name} ({usn}) ಅವರ ಮಾಸಿಕ ಶೈಕ್ಷಣಿಕ ವರದಿ: "
            f"ಸರಾಸರಿ ಹಾಜರಾತಿ: {avg_attendance:.1f}%, ಅಸೈನ್‌ಮೆಂಟ್ ಪೂರ್ಣತೆ: {avg_completion:.1f}%, ಪ್ರಸ್ತುತ GPA: {gpa:.2f}. "
            f"ಅಧ್ಯಾಪಕರ ಟಿಪ್ಪಣಿ: {behavior_highlights}."
        )
    elif preferred_language == "hi":
        msg_local = (
            f"प्रिय {parent_name}, {student_name} ({usn}) का मासिक शैक्षणिक सारांश: "
            f"औसत उपस्थिति: {avg_attendance:.1f}%, असाइनमेंट पूर्णता: {avg_completion:.1f}%, वर्तमान GPA: {gpa:.2f}। "
            f"शिक्षक टिप्पणी: {behavior_highlights}।"
        )
    else:
        msg_local = msg_en

    return {"message_en": msg_en, "message_local": msg_local, "mode": "deterministic_fallback"}


def generate_substitution_summary(
    leave_faculty_name: str,
    day_of_week: str,
    assignments_summary: list[dict[str, Any]],
) -> str:
    if not assignments_summary:
        return f"No scheduled classes impacted for {leave_faculty_name} on {day_of_week}."

    prompt = (
        f"Summarize a conflict-free faculty substitution plan in 2 concise sentences.\n"
        f"Faculty on leave: {leave_faculty_name} on {day_of_week}. Plan: {json.dumps(assignments_summary)}.\n"
        'Return JSON: {"summary": "..."}'
    )
    ai_res = _try_gemini_json(prompt)
    if ai_res and ai_res.get("summary"):
        return str(ai_res["summary"])

    parts = [
        f"P{s['period_number']} {s['course_code']} ({s['start_time']}) -> {s['substitute_faculty_name']}"
        for s in assignments_summary
    ]
    return f"Conflict-free substitution plan for {leave_faculty_name} ({day_of_week}): " + "; ".join(parts) + "."
