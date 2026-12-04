from __future__ import annotations

import json
import secrets
import sqlite3
import threading
import uuid
from contextlib import contextmanager
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Iterator, Optional

from app.config import get_settings
from app.db.seed_data import seed_sqlite_db
from app.services.auth import hash_password


SQLITE_SCHEMA_SQL = """
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    full_name TEXT NOT NULL,
    role TEXT NOT NULL,
    preferred_language TEXT NOT NULL DEFAULT 'en',
    avatar_url TEXT,
    phone TEXT,
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS students (
    id TEXT PRIMARY KEY,
    user_id TEXT UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    usn TEXT UNIQUE NOT NULL,
    dob TEXT NOT NULL,
    department TEXT NOT NULL,
    semester INTEGER NOT NULL,
    section TEXT NOT NULL,
    parent_name TEXT NOT NULL,
    parent_phone TEXT NOT NULL,
    parent_email TEXT NOT NULL,
    gpa REAL NOT NULL DEFAULT 0.0,
    risk_level TEXT NOT NULL DEFAULT 'LOW',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS faculty (
    id TEXT PRIMARY KEY,
    user_id TEXT UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    employee_id TEXT UNIQUE NOT NULL,
    department TEXT NOT NULL,
    designation TEXT NOT NULL DEFAULT 'Assistant Professor',
    is_on_leave INTEGER NOT NULL DEFAULT 0,
    leave_date TEXT,
    max_daily_periods INTEGER NOT NULL DEFAULT 4,
    subjects_qualified TEXT NOT NULL DEFAULT '[]',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS courses (
    id TEXT PRIMARY KEY,
    code TEXT NOT NULL,
    title TEXT NOT NULL,
    department TEXT NOT NULL,
    semester INTEGER NOT NULL,
    section TEXT NOT NULL,
    faculty_id TEXT NOT NULL REFERENCES faculty(id) ON DELETE RESTRICT,
    credits INTEGER NOT NULL DEFAULT 4,
    description TEXT NOT NULL DEFAULT '',
    color_theme TEXT NOT NULL DEFAULT 'indigo',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    UNIQUE (code, semester, section)
);

CREATE TABLE IF NOT EXISTS enrollments (
    id TEXT PRIMARY KEY,
    student_id TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    completion_pct REAL NOT NULL DEFAULT 0.0,
    internal_score REAL NOT NULL DEFAULT 0.0,
    attendance_pct REAL NOT NULL DEFAULT 100.0,
    status TEXT NOT NULL DEFAULT 'ACTIVE',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    UNIQUE (student_id, course_id)
);

CREATE TABLE IF NOT EXISTS course_materials (
    id TEXT PRIMARY KEY,
    course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    material_type TEXT NOT NULL DEFAULT 'NOTE',
    content_summary TEXT NOT NULL,
    file_url TEXT,
    module_name TEXT NOT NULL DEFAULT 'Module 1',
    posted_by TEXT NOT NULL REFERENCES faculty(id) ON DELETE RESTRICT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS assignments (
    id TEXT PRIMARY KEY,
    course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    due_date TEXT NOT NULL,
    max_marks REAL NOT NULL DEFAULT 100.0,
    is_published INTEGER NOT NULL DEFAULT 1,
    created_by TEXT NOT NULL REFERENCES faculty(id) ON DELETE RESTRICT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS submissions (
    id TEXT PRIMARY KEY,
    assignment_id TEXT NOT NULL REFERENCES assignments(id) ON DELETE CASCADE,
    student_id TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    status TEXT NOT NULL DEFAULT 'NOT_STARTED',
    score REAL,
    submitted_at TEXT,
    feedback TEXT,
    submission_url TEXT,
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    UNIQUE (assignment_id, student_id)
);

CREATE TABLE IF NOT EXISTS attendance (
    id TEXT PRIMARY KEY,
    student_id TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    date TEXT NOT NULL,
    period_number INTEGER NOT NULL DEFAULT 1,
    status TEXT NOT NULL,
    marked_by TEXT REFERENCES faculty(id) ON DELETE SET NULL,
    remarks TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    UNIQUE (student_id, course_id, date, period_number)
);

CREATE TABLE IF NOT EXISTS timetable (
    id TEXT PRIMARY KEY,
    course_id TEXT NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    faculty_id TEXT NOT NULL REFERENCES faculty(id) ON DELETE RESTRICT,
    substitute_faculty_id TEXT REFERENCES faculty(id) ON DELETE SET NULL,
    day_of_week TEXT NOT NULL,
    period_number INTEGER NOT NULL,
    start_time TEXT NOT NULL,
    end_time TEXT NOT NULL,
    room TEXT NOT NULL,
    semester INTEGER NOT NULL,
    section TEXT NOT NULL,
    is_substituted INTEGER NOT NULL DEFAULT 0,
    substitution_date TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    UNIQUE (semester, section, day_of_week, period_number)
);

CREATE TABLE IF NOT EXISTS events (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    event_type TEXT NOT NULL,
    course_id TEXT REFERENCES courses(id) ON DELETE CASCADE,
    start_time TEXT NOT NULL,
    end_time TEXT NOT NULL,
    location TEXT NOT NULL DEFAULT 'Campus',
    is_live INTEGER NOT NULL DEFAULT 0,
    created_by TEXT REFERENCES users(id) ON DELETE SET NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS student_behavior_logs (
    id TEXT PRIMARY KEY,
    student_id TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    course_id TEXT REFERENCES courses(id) ON DELETE SET NULL,
    logged_by TEXT NOT NULL REFERENCES faculty(id) ON DELETE RESTRICT,
    sentiment TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'Classroom Engagement',
    note TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS agent_approvals (
    id TEXT PRIMARY KEY,
    agent_type TEXT NOT NULL,
    category TEXT NOT NULL,
    title TEXT NOT NULL,
    target_role TEXT NOT NULL DEFAULT 'ADMIN',
    assigned_to_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
    student_id TEXT REFERENCES students(id) ON DELETE CASCADE,
    faculty_id TEXT REFERENCES faculty(id) ON DELETE CASCADE,
    course_id TEXT REFERENCES courses(id) ON DELETE CASCADE,
    reasoning_trace TEXT NOT NULL DEFAULT '[]',
    confidence_score REAL NOT NULL DEFAULT 0.9,
    payload TEXT NOT NULL DEFAULT '{}',
    draft_message_en TEXT NOT NULL DEFAULT '',
    draft_message_local TEXT NOT NULL DEFAULT '',
    target_language TEXT NOT NULL DEFAULT 'en',
    status TEXT NOT NULL DEFAULT 'PENDING_APPROVAL',
    reviewed_by TEXT REFERENCES users(id) ON DELETE SET NULL,
    reviewed_at TEXT,
    review_note TEXT,
    audit_log TEXT NOT NULL DEFAULT '[]',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS parent_communications (
    id TEXT PRIMARY KEY,
    student_id TEXT NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    approval_id TEXT REFERENCES agent_approvals(id) ON DELETE SET NULL,
    communication_type TEXT NOT NULL,
    channel TEXT NOT NULL DEFAULT 'WHATSAPP',
    language TEXT NOT NULL DEFAULT 'en',
    message_en TEXT NOT NULL,
    message_local TEXT NOT NULL,
    recipient_phone TEXT NOT NULL,
    recipient_email TEXT NOT NULL,
    ack_token TEXT UNIQUE NOT NULL,
    status TEXT NOT NULL DEFAULT 'STAGED',
    sent_at TEXT,
    acknowledged_at TEXT,
    parent_feedback_note TEXT,
    callback_requested INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS audit_logs (
    id TEXT PRIMARY KEY,
    actor_user_id TEXT REFERENCES users(id) ON DELETE SET NULL,
    actor_role TEXT NOT NULL,
    action TEXT NOT NULL,
    entity_type TEXT NOT NULL,
    entity_id TEXT,
    details TEXT NOT NULL DEFAULT '{}',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS notifications (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'GENERAL',
    link_url TEXT,
    is_read INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
"""


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _parse_json(value: Any, default: Any) -> Any:
    if value is None:
        return default
    if isinstance(value, (list, dict)):
        return value
    try:
        return json.loads(value)
    except Exception:
        return default


def _row_to_dict(row: Optional[sqlite3.Row]) -> Optional[dict[str, Any]]:
    if row is None:
        return None
    return dict(row)


def get_optional_supabase_client() -> Any:
    settings = get_settings()
    if settings.supabase_url and settings.supabase_service_role_key:
        try:
            from supabase import create_client

            return create_client(settings.supabase_url, settings.supabase_service_role_key)
        except Exception:
            return None
    return None


class CampusRepository:
    def __init__(self, db_path: Optional[str] = None) -> None:
        settings = get_settings()
        self.db_path = db_path or settings.local_sqlite_path
        self._lock = threading.RLock()
        self._initialized = False

    @contextmanager
    def _conn(self) -> Iterator[sqlite3.Connection]:
        Path(self.db_path).parent.mkdir(parents=True, exist_ok=True)
        with self._lock:
            conn = sqlite3.connect(self.db_path, check_same_thread=False)
            conn.row_factory = sqlite3.Row
            conn.execute("PRAGMA foreign_keys = ON")
            try:
                yield conn
                conn.commit()
            except Exception:
                conn.rollback()
                raise
            finally:
                conn.close()

    def ensure_initialized(self) -> None:
        if self._initialized:
            return
        with self._conn() as conn:
            conn.executescript(SQLITE_SCHEMA_SQL)
            seed_sqlite_db(conn)
            # Upgrade stale 2-student local demo DBs automatically to the 6-student roster
            st_count = conn.execute("SELECT COUNT(*) FROM students").fetchone()[0]
            has_rohan = conn.execute("SELECT 1 FROM students WHERE usn = '4AL23CS028'").fetchone()
            if st_count == 2 and not has_rohan:
                self.reset_demo_db()
        self._initialized = True

    def reset_demo_db(self) -> None:
        with self._conn() as conn:
            for table in [
                "notifications",
                "audit_logs",
                "parent_communications",
                "agent_approvals",
                "student_behavior_logs",
                "events",
                "timetable",
                "attendance",
                "submissions",
                "assignments",
                "course_materials",
                "enrollments",
                "courses",
                "faculty",
                "students",
                "users",
            ]:
                conn.execute(f"DELETE FROM {table}")
            seed_sqlite_db(conn)
        self._initialized = True

    # -------------------------------------------------------------------------
    # AUTH & USER LOOKUPS
    # -------------------------------------------------------------------------
    def _enrich_user(self, conn: sqlite3.Connection, user: dict[str, Any]) -> dict[str, Any]:
        enriched = dict(user)
        if user["role"] == "STUDENT":
            st = _row_to_dict(
                conn.execute("SELECT * FROM students WHERE user_id = ?", (user["id"],)).fetchone()
            )
            if st:
                enriched["student_id"] = st["id"]
                enriched["usn"] = st["usn"]
                enriched["department"] = st["department"]
                enriched["semester"] = st["semester"]
                enriched["section"] = st["section"]
        elif user["role"] == "FACULTY":
            fac = _row_to_dict(
                conn.execute("SELECT * FROM faculty WHERE user_id = ?", (user["id"],)).fetchone()
            )
            if fac:
                enriched["faculty_id"] = fac["id"]
                enriched["employee_id"] = fac["employee_id"]
                enriched["department"] = fac["department"]
        elif user["role"] == "ADMIN":
            enriched["department"] = "Institutional Academic Operations"
        return enriched

    def get_user_by_usn(self, usn: str) -> Optional[dict[str, Any]]:
        self.ensure_initialized()
        with self._conn() as conn:
            row = conn.execute(
                """
                SELECT u.*
                FROM students s
                JOIN users u ON u.id = s.user_id
                WHERE upper(s.usn) = upper(?)
                """,
                (usn.strip(),),
            ).fetchone()
            if not row:
                return None
            return self._enrich_user(conn, dict(row))

    def get_user_by_email(self, email: str) -> Optional[dict[str, Any]]:
        self.ensure_initialized()
        with self._conn() as conn:
            row = conn.execute("SELECT * FROM users WHERE lower(email) = lower(?)", (email.strip(),)).fetchone()
            if not row:
                return None
            return self._enrich_user(conn, dict(row))

    def get_user_by_id(self, user_id: str) -> Optional[dict[str, Any]]:
        self.ensure_initialized()
        with self._conn() as conn:
            row = conn.execute("SELECT * FROM users WHERE id = ?", (user_id,)).fetchone()
            if not row:
                return None
            return self._enrich_user(conn, dict(row))

    def get_demo_user_for_role(
        self,
        role: str,
        user_id: Optional[str] = None,
        usn: Optional[str] = None,
    ) -> Optional[dict[str, Any]]:
        self.ensure_initialized()
        with self._conn() as conn:
            if role == "STUDENT" and usn:
                row = conn.execute(
                    """
                    SELECT u.*
                    FROM students s
                    JOIN users u ON u.id = s.user_id
                    WHERE upper(s.usn) = upper(?) AND u.role = 'STUDENT'
                    """,
                    (usn.strip(),),
                ).fetchone()
            elif user_id:
                row = conn.execute(
                    "SELECT * FROM users WHERE id = ? AND role = ?",
                    (user_id, role),
                ).fetchone()
            else:
                if role == "FACULTY":
                    # Default to Dr. Vikramaditya Nair (BCS502) where Aarav's alerts live
                    row = conn.execute(
                        "SELECT * FROM users WHERE id = '20000000-0000-0000-0000-000000000002'"
                    ).fetchone()
                    if not row:
                        row = conn.execute("SELECT * FROM users WHERE role = 'FACULTY' LIMIT 1").fetchone()
                else:
                    row = conn.execute("SELECT * FROM users WHERE role = ? ORDER BY id LIMIT 1", (role,)).fetchone()
            if not row:
                return None
            return self._enrich_user(conn, dict(row))

    def list_demo_accounts(self) -> list[dict[str, Any]]:
        self.ensure_initialized()
        with self._conn() as conn:
            rows = conn.execute("SELECT * FROM users ORDER BY role, id").fetchall()
            result = []
            for r in rows:
                u = self._enrich_user(conn, dict(r))
                u.pop("password_hash", None)
                result.append(u)
            return result

    # -------------------------------------------------------------------------
    # METRIC & RISK RECALCULATIONS
    # -------------------------------------------------------------------------
    def recalculate_enrollment(self, conn: sqlite3.Connection, student_id: str, course_id: str) -> dict[str, Any]:
        assignments = conn.execute(
            "SELECT id, max_marks FROM assignments WHERE course_id = ? AND is_published = 1",
            (course_id,),
        ).fetchall()
        total_assign = len(assignments)
        completed_count = 0
        graded_pcts: list[float] = []
        for a in assignments:
            sub = conn.execute(
                "SELECT status, score FROM submissions WHERE assignment_id = ? AND student_id = ?",
                (a["id"], student_id),
            ).fetchone()
            if sub:
                if sub["status"] in ("SUBMITTED", "GRADED"):
                    completed_count += 1
                if sub["status"] == "GRADED" and sub["score"] is not None and a["max_marks"] > 0:
                    graded_pcts.append(round((float(sub["score"]) / float(a["max_marks"])) * 100.0, 2))

        completion_pct = round((completed_count / total_assign) * 100.0, 2) if total_assign > 0 else 100.0

        att_rows = conn.execute(
            "SELECT status FROM attendance WHERE student_id = ? AND course_id = ?",
            (student_id, course_id),
        ).fetchall()
        if att_rows:
            present_equiv = sum(1.0 if r["status"] in ("PRESENT", "LATE") else 0.0 for r in att_rows)
            attendance_pct = round((present_equiv / len(att_rows)) * 100.0, 2)
        else:
            attendance_pct = 100.0

        current_enr = conn.execute(
            "SELECT internal_score FROM enrollments WHERE student_id = ? AND course_id = ?",
            (student_id, course_id),
        ).fetchone()
        internal_score = (
            round(sum(graded_pcts) / len(graded_pcts), 2)
            if graded_pcts
            else (float(current_enr["internal_score"]) if current_enr else 0.0)
        )
        enr_status = "AT_RISK" if (attendance_pct < 75.0 or (graded_pcts and internal_score < 50.0)) else "ACTIVE"

        conn.execute(
            """
            UPDATE enrollments
            SET completion_pct = ?, internal_score = ?, attendance_pct = ?, status = ?
            WHERE student_id = ? AND course_id = ?
            """,
            (completion_pct, internal_score, attendance_pct, enr_status, student_id, course_id),
        )
        return {
            "completion_pct": completion_pct,
            "internal_score": internal_score,
            "attendance_pct": attendance_pct,
            "status": enr_status,
        }

    def recalculate_student_risk(self, conn: sqlite3.Connection, student_id: str) -> str:
        enr_rows = conn.execute(
            "SELECT attendance_pct, internal_score FROM enrollments WHERE student_id = ?",
            (student_id,),
        ).fetchall()
        concerns = conn.execute(
            "SELECT COUNT(*) FROM student_behavior_logs WHERE student_id = ? AND sentiment = 'CONCERN'",
            (student_id,),
        ).fetchone()[0]
        streak = self._compute_max_consecutive_absences(conn, student_id)

        low_att = any(float(r["attendance_pct"]) < 75.0 for r in enr_rows)
        low_grade = any(float(r["internal_score"]) > 0 and float(r["internal_score"]) < 50.0 for r in enr_rows)

        score = 0
        if low_att:
            score += 2
        if streak >= 3:
            score += 2
        if low_grade:
            score += 1
        if concerns > 0:
            score += 1

        if score >= 5:
            risk = "CRITICAL"
        elif score >= 3:
            risk = "HIGH"
        elif score >= 1:
            risk = "MEDIUM"
        else:
            risk = "LOW"

        conn.execute("UPDATE students SET risk_level = ? WHERE id = ?", (risk, student_id))
        return risk

    def _compute_max_consecutive_absences(self, conn: sqlite3.Connection, student_id: str) -> int:
        courses = conn.execute(
            "SELECT course_id FROM enrollments WHERE student_id = ?",
            (student_id,),
        ).fetchall()
        max_streak = 0
        for c in courses:
            rows = conn.execute(
                """
                SELECT status FROM attendance
                WHERE student_id = ? AND course_id = ?
                ORDER BY date DESC, period_number DESC
                LIMIT 10
                """,
                (student_id, c["course_id"]),
            ).fetchall()
            streak = 0
            for r in rows:
                if r["status"] == "ABSENT":
                    streak += 1
                else:
                    break
            max_streak = max(max_streak, streak)
        return max_streak

    # -------------------------------------------------------------------------
    # STUDENT PORTAL QUERIES & MUTATIONS
    # -------------------------------------------------------------------------
    def get_student_by_user_id(self, user_id: str) -> Optional[dict[str, Any]]:
        self.ensure_initialized()
        with self._conn() as conn:
            row = conn.execute(
                """
                SELECT s.*, u.full_name, u.email, u.preferred_language, u.avatar_url, u.phone
                FROM students s
                JOIN users u ON u.id = s.user_id
                WHERE s.user_id = ?
                """,
                (user_id,),
            ).fetchone()
            return _row_to_dict(row)

    def get_student_dashboard(self, student_id: str) -> dict[str, Any]:
        self.ensure_initialized()
        with self._conn() as conn:
            student = _row_to_dict(
                conn.execute(
                    """
                    SELECT s.*, u.full_name, u.email, u.preferred_language, u.avatar_url, u.phone
                    FROM students s
                    JOIN users u ON u.id = s.user_id
                    WHERE s.id = ?
                    """,
                    (student_id,),
                ).fetchone()
            )
            if not student:
                raise ValueError("Student profile not found")

            courses_rows = conn.execute(
                """
                SELECT c.*, e.completion_pct, e.internal_score, e.attendance_pct, e.status AS enrollment_status,
                       u.full_name AS faculty_name, f.designation AS faculty_designation
                FROM enrollments e
                JOIN courses c ON c.id = e.course_id
                JOIN faculty f ON f.id = c.faculty_id
                JOIN users u ON u.id = f.user_id
                WHERE e.student_id = ?
                ORDER BY c.code
                """,
                (student_id,),
            ).fetchall()

            course_cards = []
            for cr in courses_rows:
                next_assign = conn.execute(
                    """
                    SELECT a.id, a.title, a.due_date, a.max_marks,
                           COALESCE(sub.status, 'NOT_STARTED') AS submission_status,
                           sub.score
                    FROM assignments a
                    LEFT JOIN submissions sub ON sub.assignment_id = a.id AND sub.student_id = ?
                    WHERE a.course_id = ? AND a.is_published = 1
                    ORDER BY
                        CASE COALESCE(sub.status, 'NOT_STARTED')
                            WHEN 'NOT_STARTED' THEN 0
                            WHEN 'IN_PROGRESS' THEN 1
                            WHEN 'SUBMITTED' THEN 2
                            ELSE 3
                        END,
                        a.due_date ASC
                    LIMIT 1
                    """,
                    (student_id, cr["id"]),
                ).fetchone()
                card = dict(cr)
                card["current_assignment"] = dict(next_assign) if next_assign else None
                course_cards.append(card)

            now_iso = _now_iso()
            week_iso = (datetime.now(timezone.utc) + timedelta(days=7)).isoformat()

            events_rows = conn.execute(
                """
                SELECT ev.*, c.code AS course_code, c.title AS course_title
                FROM events ev
                LEFT JOIN courses c ON c.id = ev.course_id
                WHERE ev.end_time >= ?
                  AND (
                      ev.course_id IS NULL
                      OR ev.course_id IN (SELECT course_id FROM enrollments WHERE student_id = ?)
                  )
                ORDER BY ev.is_live DESC, ev.start_time ASC
                LIMIT 12
                """,
                (now_iso, student_id),
            ).fetchall()
            upcoming_events = [dict(r) for r in events_rows]

            pending_week_deadlines = conn.execute(
                """
                SELECT COUNT(*)
                FROM assignments a
                JOIN enrollments e ON e.course_id = a.course_id AND e.student_id = ?
                LEFT JOIN submissions s ON s.assignment_id = a.id AND s.student_id = ?
                WHERE a.due_date >= ? AND a.due_date <= ?
                  AND COALESCE(s.status, 'NOT_STARTED') IN ('NOT_STARTED', 'IN_PROGRESS')
                """,
                (student_id, student_id, now_iso, week_iso),
            ).fetchone()[0]

            live_classes_count = sum(1 for ev in upcoming_events if ev["event_type"] == "LIVE_CLASS")
            active_live_event = next((ev for ev in upcoming_events if ev["is_live"]), None)

            up_next = upcoming_events[0] if upcoming_events else None
            unread_count = conn.execute(
                "SELECT COUNT(*) FROM notifications WHERE user_id = ? AND is_read = 0",
                (student["user_id"],),
            ).fetchone()[0]

            today_name = date.today().strftime("%A").upper()
            if today_name == "SUNDAY":
                today_name = "FRIDAY"

            today_timetable = self._query_student_timetable(conn, student, today_name)

            return {
                "student": student,
                "courses": course_cards,
                "up_next": up_next,
                "active_live_class": active_live_event,
                "summary": {
                    "pending_deadlines_week": pending_week_deadlines,
                    "upcoming_live_classes": live_classes_count,
                    "unread_notifications": unread_count,
                    "overall_attendance_pct": round(
                        sum(float(c["attendance_pct"]) for c in course_cards) / max(len(course_cards), 1), 1
                    ),
                },
                "today_day": today_name,
                "today_timetable": today_timetable,
                "upcoming_events": upcoming_events[:5],
            }

    def get_student_courses_detail(self, student_id: str, course_id: Optional[str] = None) -> list[dict[str, Any]]:
        self.ensure_initialized()
        with self._conn() as conn:
            sql = """
                SELECT c.*, e.completion_pct, e.internal_score, e.attendance_pct, e.status AS enrollment_status,
                       u.full_name AS faculty_name, f.designation AS faculty_designation, f.is_on_leave AS faculty_on_leave
                FROM enrollments e
                JOIN courses c ON c.id = e.course_id
                JOIN faculty f ON f.id = c.faculty_id
                JOIN users u ON u.id = f.user_id
                WHERE e.student_id = ?
            """
            params: list[Any] = [student_id]
            if course_id:
                sql += " AND c.id = ?"
                params.append(course_id)
            sql += " ORDER BY c.code"
            courses = conn.execute(sql, params).fetchall()

            result = []
            for cr in courses:
                c_dict = dict(cr)
                materials = conn.execute(
                    """
                    SELECT cm.*, u.full_name AS posted_by_name
                    FROM course_materials cm
                    JOIN faculty f ON f.id = cm.posted_by
                    JOIN users u ON u.id = f.user_id
                    WHERE cm.course_id = ?
                    ORDER BY cm.created_at DESC
                    """,
                    (cr["id"],),
                ).fetchall()
                assignments = conn.execute(
                    """
                    SELECT a.*, sub.id AS submission_id,
                           COALESCE(sub.status, 'NOT_STARTED') AS submission_status,
                           sub.score, sub.submitted_at, sub.feedback, sub.submission_url
                    FROM assignments a
                    LEFT JOIN submissions sub ON sub.assignment_id = a.id AND sub.student_id = ?
                    WHERE a.course_id = ? AND a.is_published = 1
                    ORDER BY a.due_date ASC
                    """,
                    (student_id, cr["id"]),
                ).fetchall()
                c_dict["materials"] = [dict(m) for m in materials]
                c_dict["assignments"] = [dict(a) for a in assignments]
                result.append(c_dict)
            return result

    def submit_student_assignment(
        self,
        student_id: str,
        assignment_id: str,
        submission_url: Optional[str],
        notes: Optional[str],
    ) -> dict[str, Any]:
        self.ensure_initialized()
        with self._conn() as conn:
            assign = conn.execute("SELECT * FROM assignments WHERE id = ?", (assignment_id,)).fetchone()
            if not assign:
                raise ValueError("Assignment not found")
            enrolled = conn.execute(
                "SELECT 1 FROM enrollments WHERE student_id = ? AND course_id = ?",
                (student_id, assign["course_id"]),
            ).fetchone()
            if not enrolled:
                raise PermissionError("Student is not enrolled in this course")

            now_iso = _now_iso()
            existing = conn.execute(
                "SELECT id FROM submissions WHERE assignment_id = ? AND student_id = ?",
                (assignment_id, student_id),
            ).fetchone()
            url_val = submission_url or f"https://lms.alvas.edu.in/submissions/{student_id[:8]}/{assignment_id[:8]}"
            if existing:
                conn.execute(
                    """
                    UPDATE submissions
                    SET status = 'SUBMITTED', submitted_at = ?, submission_url = ?, feedback = COALESCE(?, feedback), updated_at = ?
                    WHERE id = ?
                    """,
                    (now_iso, url_val, notes, now_iso, existing["id"]),
                )
                sub_id = existing["id"]
            else:
                sub_id = str(uuid.uuid4())
                conn.execute(
                    """
                    INSERT INTO submissions (id, assignment_id, student_id, status, submitted_at, submission_url, feedback, updated_at)
                    VALUES (?, ?, ?, 'SUBMITTED', ?, ?, ?, ?)
                    """,
                    (sub_id, assignment_id, student_id, now_iso, url_val, notes, now_iso),
                )

            metrics = self.recalculate_enrollment(conn, student_id, assign["course_id"])
            return {
                "submission_id": sub_id,
                "assignment_id": assignment_id,
                "status": "SUBMITTED",
                "submitted_at": now_iso,
                "enrollment_metrics": metrics,
            }

    def get_student_calendar(self, student_id: str) -> list[dict[str, Any]]:
        self.ensure_initialized()
        with self._conn() as conn:
            rows = conn.execute(
                """
                SELECT ev.*, c.code AS course_code, c.title AS course_title, c.color_theme
                FROM events ev
                LEFT JOIN courses c ON c.id = ev.course_id
                WHERE ev.course_id IS NULL
                   OR ev.course_id IN (SELECT course_id FROM enrollments WHERE student_id = ?)
                ORDER BY ev.start_time ASC
                """,
                (student_id,),
            ).fetchall()
            return [dict(r) for r in rows]

    def _query_student_timetable(
        self,
        conn: sqlite3.Connection,
        student: dict[str, Any],
        day_of_week: Optional[str] = None,
    ) -> list[dict[str, Any]]:
        sql = """
            SELECT t.*,
                   c.code AS course_code, c.title AS course_title, c.color_theme,
                   u_orig.full_name AS faculty_name,
                   u_sub.full_name AS substitute_faculty_name
            FROM timetable t
            JOIN courses c ON c.id = t.course_id
            JOIN faculty f_orig ON f_orig.id = t.faculty_id
            JOIN users u_orig ON u_orig.id = f_orig.user_id
            LEFT JOIN faculty f_sub ON f_sub.id = t.substitute_faculty_id
            LEFT JOIN users u_sub ON u_sub.id = f_sub.user_id
            WHERE t.semester = ? AND t.section = ?
              AND t.course_id IN (SELECT course_id FROM enrollments WHERE student_id = ?)
        """
        params: list[Any] = [student["semester"], student["section"], student["id"]]
        if day_of_week:
            sql += " AND t.day_of_week = ?"
            params.append(day_of_week.upper())
        sql += " ORDER BY CASE t.day_of_week WHEN 'MONDAY' THEN 1 WHEN 'TUESDAY' THEN 2 WHEN 'WEDNESDAY' THEN 3 WHEN 'THURSDAY' THEN 4 WHEN 'FRIDAY' THEN 5 ELSE 6 END, t.period_number"
        rows = conn.execute(sql, params).fetchall()
        return [
            {
                **dict(r),
                "is_substituted": bool(r["is_substituted"]),
            }
            for r in rows
        ]

    def get_student_timetable(self, student_id: str, day_of_week: Optional[str] = None) -> list[dict[str, Any]]:
        self.ensure_initialized()
        with self._conn() as conn:
            student = _row_to_dict(conn.execute("SELECT * FROM students WHERE id = ?", (student_id,)).fetchone())
            if not student:
                raise ValueError("Student not found")
            return self._query_student_timetable(conn, student, day_of_week)

    def get_student_grades_and_attendance(self, student_id: str) -> dict[str, Any]:
        self.ensure_initialized()
        with self._conn() as conn:
            enrollments = conn.execute(
                """
                SELECT e.*, c.code, c.title, c.credits, u.full_name AS faculty_name
                FROM enrollments e
                JOIN courses c ON c.id = e.course_id
                JOIN faculty f ON f.id = c.faculty_id
                JOIN users u ON u.id = f.user_id
                WHERE e.student_id = ?
                ORDER BY c.code
                """,
                (student_id,),
            ).fetchall()
            submissions = conn.execute(
                """
                SELECT a.title AS assignment_title, a.max_marks, a.due_date, c.code AS course_code, c.title AS course_title,
                       s.status, s.score, s.submitted_at, s.feedback
                FROM assignments a
                JOIN courses c ON c.id = a.course_id
                JOIN enrollments e ON e.course_id = c.id AND e.student_id = ?
                LEFT JOIN submissions s ON s.assignment_id = a.id AND s.student_id = ?
                ORDER BY a.due_date DESC
                """,
                (student_id, student_id),
            ).fetchall()
            attendance = conn.execute(
                """
                SELECT att.*, c.code AS course_code, c.title AS course_title
                FROM attendance att
                JOIN courses c ON c.id = att.course_id
                WHERE att.student_id = ?
                ORDER BY att.date DESC, att.period_number DESC
                LIMIT 50
                """,
                (student_id,),
            ).fetchall()
            return {
                "enrollments": [dict(r) for r in enrollments],
                "submissions": [dict(r) for r in submissions],
                "attendance_records": [dict(r) for r in attendance],
            }

    def get_notifications(self, user_id: str) -> list[dict[str, Any]]:
        self.ensure_initialized()
        with self._conn() as conn:
            rows = conn.execute(
                "SELECT * FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 25",
                (user_id,),
            ).fetchall()
            return [{**dict(r), "is_read": bool(r["is_read"])} for r in rows]

    def mark_notification_read(self, user_id: str, notification_id: Optional[str] = None) -> int:
        self.ensure_initialized()
        with self._conn() as conn:
            if notification_id:
                cur = conn.execute(
                    "UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?",
                    (notification_id, user_id),
                )
            else:
                cur = conn.execute("UPDATE notifications SET is_read = 1 WHERE user_id = ?", (user_id,))
            return cur.rowcount

    def create_notification(
        self,
        user_id: str,
        title: str,
        message: str,
        category: str = "GENERAL",
        link_url: Optional[str] = None,
    ) -> dict[str, Any]:
        self.ensure_initialized()
        notif_id = str(uuid.uuid4())
        now_iso = _now_iso()
        with self._conn() as conn:
            conn.execute(
                """
                INSERT INTO notifications (id, user_id, title, message, category, link_url, is_read, created_at)
                VALUES (?, ?, ?, ?, ?, ?, 0, ?)
                """,
                (notif_id, user_id, title, message, category, link_url, now_iso),
            )
        return {
            "id": notif_id,
            "user_id": user_id,
            "title": title,
            "message": message,
            "category": category,
            "link_url": link_url,
            "is_read": False,
            "created_at": now_iso,
        }

    # -------------------------------------------------------------------------
    # FACULTY PORTAL QUERIES & MUTATIONS
    # -------------------------------------------------------------------------
    def get_faculty_by_user_id(self, user_id: str) -> Optional[dict[str, Any]]:
        self.ensure_initialized()
        with self._conn() as conn:
            row = conn.execute(
                """
                SELECT f.*, u.full_name, u.email, u.preferred_language, u.phone
                FROM faculty f
                JOIN users u ON u.id = f.user_id
                WHERE f.user_id = ?
                """,
                (user_id,),
            ).fetchone()
            if not row:
                return None
            d = dict(row)
            d["is_on_leave"] = bool(d["is_on_leave"])
            d["subjects_qualified"] = _parse_json(d["subjects_qualified"], [])
            return d

    def get_faculty_dashboard(self, faculty_id: str) -> dict[str, Any]:
        self.ensure_initialized()
        with self._conn() as conn:
            fac = _row_to_dict(
                conn.execute(
                    """
                    SELECT f.*, u.full_name, u.email, u.preferred_language, u.phone
                    FROM faculty f
                    JOIN users u ON u.id = f.user_id
                    WHERE f.id = ?
                    """,
                    (faculty_id,),
                ).fetchone()
            )
            if not fac:
                raise ValueError("Faculty not found")
            fac["is_on_leave"] = bool(fac["is_on_leave"])
            fac["subjects_qualified"] = _parse_json(fac["subjects_qualified"], [])

            courses = conn.execute(
                """
                SELECT c.*,
                       COUNT(DISTINCT e.student_id) AS student_count,
                       ROUND(AVG(e.attendance_pct), 1) AS avg_attendance_pct,
                       ROUND(AVG(e.completion_pct), 1) AS avg_completion_pct,
                       SUM(CASE WHEN s.risk_level IN ('HIGH', 'CRITICAL') THEN 1 ELSE 0 END) AS at_risk_count
                FROM courses c
                LEFT JOIN enrollments e ON e.course_id = c.id
                LEFT JOIN students s ON s.id = e.student_id
                WHERE c.faculty_id = ?
                GROUP BY c.id
                ORDER BY c.code
                """,
                (faculty_id,),
            ).fetchall()

            timetable = conn.execute(
                """
                SELECT t.*, c.code AS course_code, c.title AS course_title,
                       u_sub.full_name AS substitute_faculty_name
                FROM timetable t
                JOIN courses c ON c.id = t.course_id
                LEFT JOIN faculty f_sub ON f_sub.id = t.substitute_faculty_id
                LEFT JOIN users u_sub ON u_sub.id = f_sub.user_id
                WHERE t.faculty_id = ? OR t.substitute_faculty_id = ?
                ORDER BY CASE t.day_of_week WHEN 'MONDAY' THEN 1 WHEN 'TUESDAY' THEN 2 WHEN 'WEDNESDAY' THEN 3 WHEN 'THURSDAY' THEN 4 WHEN 'FRIDAY' THEN 5 ELSE 6 END, t.period_number
                """,
                (faculty_id, faculty_id),
            ).fetchall()

            pending_approvals = conn.execute(
                """
                SELECT COUNT(*) FROM agent_approvals
                WHERE status = 'PENDING_APPROVAL'
                  AND (
                      assigned_to_user_id = ?
                      OR (target_role = 'FACULTY' AND course_id IN (SELECT id FROM courses WHERE faculty_id = ?))
                  )
                """,
                (fac["user_id"], faculty_id),
            ).fetchone()[0]

            return {
                "faculty": fac,
                "courses": [dict(c) for c in courses],
                "timetable": [{**dict(t), "is_substituted": bool(t["is_substituted"])} for t in timetable],
                "pending_approvals_count": pending_approvals,
            }

    def get_faculty_class_detail(self, faculty_id: str, course_id: str) -> dict[str, Any]:
        self.ensure_initialized()
        with self._conn() as conn:
            course = _row_to_dict(
                conn.execute(
                    "SELECT * FROM courses WHERE id = ? AND faculty_id = ?",
                    (course_id, faculty_id),
                ).fetchone()
            )
            if not course:
                raise PermissionError("Course not found or not assigned to this faculty member")

            roster_rows = conn.execute(
                """
                SELECT s.id AS student_id, s.usn, s.semester, s.section, s.risk_level, s.gpa,
                       u.full_name, u.email, u.preferred_language,
                       e.attendance_pct, e.internal_score, e.completion_pct, e.status AS enrollment_status
                FROM enrollments e
                JOIN students s ON s.id = e.student_id
                JOIN users u ON u.id = s.user_id
                WHERE e.course_id = ?
                ORDER BY s.usn
                """,
                (course_id,),
            ).fetchall()

            roster = []
            for r in roster_rows:
                rd = dict(r)
                latest_log = conn.execute(
                    """
                    SELECT sentiment, category, note, created_at
                    FROM student_behavior_logs
                    WHERE student_id = ?
                    ORDER BY created_at DESC
                    LIMIT 1
                    """,
                    (r["student_id"],),
                ).fetchone()
                rd["latest_behavior"] = dict(latest_log) if latest_log else None
                roster.append(rd)

            materials = conn.execute(
                "SELECT * FROM course_materials WHERE course_id = ? ORDER BY created_at DESC",
                (course_id,),
            ).fetchall()

            assignments = conn.execute(
                """
                SELECT a.*,
                       COUNT(sub.id) AS total_students,
                       SUM(CASE WHEN sub.status IN ('SUBMITTED', 'GRADED') THEN 1 ELSE 0 END) AS submitted_count
                FROM assignments a
                LEFT JOIN submissions sub ON sub.assignment_id = a.id
                WHERE a.course_id = ?
                GROUP BY a.id
                ORDER BY a.due_date DESC
                """,
                (course_id,),
            ).fetchall()

            submissions = conn.execute(
                """
                SELECT sub.*, a.title AS assignment_title, a.max_marks, s.usn, u.full_name AS student_name
                FROM submissions sub
                JOIN assignments a ON a.id = sub.assignment_id
                JOIN students s ON s.id = sub.student_id
                JOIN users u ON u.id = s.user_id
                WHERE a.course_id = ?
                ORDER BY a.due_date DESC, s.usn
                """,
                (course_id,),
            ).fetchall()

            behavior_logs = conn.execute(
                """
                SELECT b.*, s.usn, u.full_name AS student_name
                FROM student_behavior_logs b
                JOIN students s ON s.id = b.student_id
                JOIN users u ON u.id = s.user_id
                WHERE b.course_id = ? OR b.logged_by = ?
                ORDER BY b.created_at DESC
                LIMIT 20
                """,
                (course_id, faculty_id),
            ).fetchall()

            return {
                "course": course,
                "roster": roster,
                "materials": [dict(m) for m in materials],
                "assignments": [dict(a) for a in assignments],
                "submissions": [dict(s) for s in submissions],
                "behavior_logs": [dict(b) for b in behavior_logs],
            }

    def set_faculty_leave(self, faculty_id: str, is_on_leave: bool, leave_date: Optional[str]) -> dict[str, Any]:
        self.ensure_initialized()
        with self._conn() as conn:
            date_val = leave_date or date.today().isoformat() if is_on_leave else None
            conn.execute(
                "UPDATE faculty SET is_on_leave = ?, leave_date = ? WHERE id = ?",
                (1 if is_on_leave else 0, date_val, faculty_id),
            )
            row = conn.execute(
                """
                SELECT f.*, u.full_name, u.email
                FROM faculty f JOIN users u ON u.id = f.user_id
                WHERE f.id = ?
                """,
                (faculty_id,),
            ).fetchone()
            if not row:
                raise ValueError("Faculty not found")
            d = dict(row)
            d["is_on_leave"] = bool(d["is_on_leave"])
            d["subjects_qualified"] = _parse_json(d["subjects_qualified"], [])
            return d

    def record_bulk_attendance(
        self,
        faculty_id: str,
        course_id: str,
        att_date: str,
        period_number: int,
        records: list[dict[str, Any]],
        is_admin: bool = False,
    ) -> list[dict[str, Any]]:
        self.ensure_initialized()
        updated: list[dict[str, Any]] = []
        with self._conn() as conn:
            if not is_admin:
                owns = conn.execute(
                    "SELECT 1 FROM courses WHERE id = ? AND faculty_id = ?",
                    (course_id, faculty_id),
                ).fetchone()
                if not owns:
                    raise PermissionError("Cannot mark attendance for an unassigned course")

            for item in records:
                student_id = item["student_id"]
                status = item["status"]
                remarks = item.get("remarks")
                existing = conn.execute(
                    """
                    SELECT id FROM attendance
                    WHERE student_id = ? AND course_id = ? AND date = ? AND period_number = ?
                    """,
                    (student_id, course_id, att_date, period_number),
                ).fetchone()
                if existing:
                    conn.execute(
                        "UPDATE attendance SET status = ?, marked_by = ?, remarks = ? WHERE id = ?",
                        (status, faculty_id, remarks, existing["id"]),
                    )
                else:
                    conn.execute(
                        """
                        INSERT INTO attendance (id, student_id, course_id, date, period_number, status, marked_by, remarks)
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                        """,
                        (str(uuid.uuid4()), student_id, course_id, att_date, period_number, status, faculty_id, remarks),
                    )
                metrics = self.recalculate_enrollment(conn, student_id, course_id)
                risk = self.recalculate_student_risk(conn, student_id)
                streak = self._compute_max_consecutive_absences(conn, student_id)
                updated.append({
                    "student_id": student_id,
                    "status": status,
                    "attendance_pct": metrics["attendance_pct"],
                    "consecutive_absences": streak,
                    "risk_level": risk,
                })
        return updated

    def create_behavior_log(
        self,
        faculty_id: str,
        student_id: str,
        course_id: Optional[str],
        sentiment: str,
        category: str,
        note: str,
    ) -> dict[str, Any]:
        self.ensure_initialized()
        log_id = str(uuid.uuid4())
        now_iso = _now_iso()
        with self._conn() as conn:
            conn.execute(
                """
                INSERT INTO student_behavior_logs (id, student_id, course_id, logged_by, sentiment, category, note, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (log_id, student_id, course_id, faculty_id, sentiment, category, note, now_iso),
            )
            risk = self.recalculate_student_risk(conn, student_id)
        return {
            "id": log_id,
            "student_id": student_id,
            "course_id": course_id,
            "logged_by": faculty_id,
            "sentiment": sentiment,
            "category": category,
            "note": note,
            "risk_level": risk,
            "created_at": now_iso,
        }

    def post_course_material(
        self,
        faculty_id: str,
        course_id: str,
        title: str,
        material_type: str,
        content_summary: str,
        file_url: Optional[str],
        module_name: str,
    ) -> dict[str, Any]:
        self.ensure_initialized()
        mat_id = str(uuid.uuid4())
        now_iso = _now_iso()
        with self._conn() as conn:
            course = _row_to_dict(
                conn.execute(
                    "SELECT * FROM courses WHERE id = ? AND faculty_id = ?",
                    (course_id, faculty_id),
                ).fetchone()
            )
            if not course:
                raise PermissionError("Course not assigned to faculty")

            conn.execute(
                """
                INSERT INTO course_materials (id, course_id, title, material_type, content_summary, file_url, module_name, posted_by, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (mat_id, course_id, title, material_type, content_summary, file_url, module_name, faculty_id, now_iso),
            )
            enrolled_users = conn.execute(
                """
                SELECT s.user_id
                FROM enrollments e
                JOIN students s ON s.id = e.student_id
                WHERE e.course_id = ?
                """,
                (course_id,),
            ).fetchall()
            for u in enrolled_users:
                conn.execute(
                    """
                    INSERT INTO notifications (id, user_id, title, message, category, link_url, is_read, created_at)
                    VALUES (?, ?, ?, ?, 'MATERIAL', ?, 0, ?)
                    """,
                    (
                        str(uuid.uuid4()),
                        u["user_id"],
                        f"New {material_type.title()} in {course['code']}: {title}",
                        content_summary[:140],
                        f"/student?tab=courses&course={course_id}",
                        now_iso,
                    ),
                )
        return {
            "id": mat_id,
            "course_id": course_id,
            "title": title,
            "material_type": material_type,
            "content_summary": content_summary,
            "file_url": file_url,
            "module_name": module_name,
            "created_at": now_iso,
        }

    def post_assignment(
        self,
        faculty_id: str,
        course_id: str,
        title: str,
        description: str,
        due_date: str,
        max_marks: float,
    ) -> dict[str, Any]:
        self.ensure_initialized()
        assign_id = str(uuid.uuid4())
        now_iso = _now_iso()
        with self._conn() as conn:
            course = _row_to_dict(
                conn.execute(
                    "SELECT * FROM courses WHERE id = ? AND faculty_id = ?",
                    (course_id, faculty_id),
                ).fetchone()
            )
            if not course:
                raise PermissionError("Course not assigned to faculty")
            fac = conn.execute("SELECT user_id FROM faculty WHERE id = ?", (faculty_id,)).fetchone()
            conn.execute(
                """
                INSERT INTO assignments (id, course_id, title, description, due_date, max_marks, is_published, created_by, created_at)
                VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)
                """,
                (assign_id, course_id, title, description, due_date, max_marks, faculty_id, now_iso),
            )

            # Initialize submissions for all enrolled students + recalculate completion_pct
            enrolled = conn.execute(
                """
                SELECT e.student_id, s.user_id
                FROM enrollments e
                JOIN students s ON s.id = e.student_id
                WHERE e.course_id = ?
                """,
                (course_id,),
            ).fetchall()
            for row in enrolled:
                conn.execute(
                    """
                    INSERT OR IGNORE INTO submissions (id, assignment_id, student_id, status, updated_at)
                    VALUES (?, ?, ?, 'NOT_STARTED', ?)
                    """,
                    (str(uuid.uuid4()), assign_id, row["student_id"], now_iso),
                )
                self.recalculate_enrollment(conn, row["student_id"], course_id)
                conn.execute(
                    """
                    INSERT INTO notifications (id, user_id, title, message, category, link_url, is_read, created_at)
                    VALUES (?, ?, ?, ?, 'ASSIGNMENT', ?, 0, ?)
                    """,
                    (
                        str(uuid.uuid4()),
                        row["user_id"],
                        f"New Assignment ({course['code']}): {title}",
                        f"Due {due_date}. {description[:110]}",
                        f"/student?tab=courses&course={course_id}",
                        now_iso,
                    ),
                )

            # Auto-create calendar event for deadline
            try:
                due_dt = datetime.fromisoformat(due_date.replace("Z", "+00:00"))
            except Exception:
                due_dt = datetime.now(timezone.utc) + timedelta(days=2)
            end_dt = due_dt + timedelta(minutes=30)
            event_id = str(uuid.uuid4())
            conn.execute(
                """
                INSERT INTO events (id, title, description, event_type, course_id, start_time, end_time, location, is_live, created_by, created_at)
                VALUES (?, ?, ?, 'ASSIGNMENT_DEADLINE', ?, ?, ?, 'Campus LMS Portal', 0, ?, ?)
                """,
                (
                    event_id,
                    f"{title} Due",
                    description,
                    course_id,
                    due_dt.isoformat(),
                    end_dt.isoformat(),
                    fac["user_id"] if fac else None,
                    now_iso,
                ),
            )
            return {
                "assignment": {
                    "id": assign_id,
                    "course_id": course_id,
                    "course_code": course["code"],
                    "title": title,
                    "description": description,
                    "due_date": due_date,
                    "max_marks": max_marks,
                },
                "event_id": event_id,
                "enrolled_students_synced": len(enrolled),
            }

    def grade_submission(
        self,
        faculty_id: str,
        submission_id: str,
        score: float,
        feedback: Optional[str],
    ) -> dict[str, Any]:
        self.ensure_initialized()
        now_iso = _now_iso()
        with self._conn() as conn:
            sub = _row_to_dict(
                conn.execute(
                    """
                    SELECT sub.*, a.course_id, a.max_marks, a.title AS assignment_title, c.faculty_id
                    FROM submissions sub
                    JOIN assignments a ON a.id = sub.assignment_id
                    JOIN courses c ON c.id = a.course_id
                    WHERE sub.id = ?
                    """,
                    (submission_id,),
                ).fetchone()
            )
            if not sub:
                raise ValueError("Submission not found")
            if sub["faculty_id"] != faculty_id:
                raise PermissionError("Cannot grade submission for unassigned course")

            prev_enr = conn.execute(
                "SELECT internal_score FROM enrollments WHERE student_id = ? AND course_id = ?",
                (sub["student_id"], sub["course_id"]),
            ).fetchone()
            prev_internal = float(prev_enr["internal_score"]) if prev_enr else 0.0

            conn.execute(
                """
                UPDATE submissions
                SET status = 'GRADED', score = ?, feedback = COALESCE(?, feedback), updated_at = ?
                WHERE id = ?
                """,
                (score, feedback, now_iso, submission_id),
            )
            metrics = self.recalculate_enrollment(conn, sub["student_id"], sub["course_id"])
            risk = self.recalculate_student_risk(conn, sub["student_id"])
            return {
                "submission_id": submission_id,
                "student_id": sub["student_id"],
                "course_id": sub["course_id"],
                "assignment_title": sub["assignment_title"],
                "score": score,
                "max_marks": sub["max_marks"],
                "score_pct": round((score / float(sub["max_marks"])) * 100.0, 2) if sub["max_marks"] else 0.0,
                "previous_internal_score": prev_internal,
                "new_internal_score": metrics["internal_score"],
                "risk_level": risk,
            }

    # -------------------------------------------------------------------------
    # ADMIN OPERATIONAL CRUD & QUERIES
    # -------------------------------------------------------------------------
    def get_admin_overview(self) -> dict[str, Any]:
        self.ensure_initialized()
        with self._conn() as conn:
            total_students = conn.execute("SELECT COUNT(*) FROM students").fetchone()[0]
            at_risk_students = conn.execute(
                "SELECT COUNT(*) FROM students WHERE risk_level IN ('HIGH', 'CRITICAL')"
            ).fetchone()[0]
            total_faculty = conn.execute("SELECT COUNT(*) FROM faculty").fetchone()[0]
            faculty_on_leave = conn.execute("SELECT COUNT(*) FROM faculty WHERE is_on_leave = 1").fetchone()[0]
            pending_approvals = conn.execute(
                "SELECT COUNT(*) FROM agent_approvals WHERE status = 'PENDING_APPROVAL'"
            ).fetchone()[0]
            active_substitutions = conn.execute(
                "SELECT COUNT(*) FROM timetable WHERE is_substituted = 1"
            ).fetchone()[0]
            parent_acks = conn.execute(
                "SELECT COUNT(*) FROM parent_communications WHERE status = 'ACKNOWLEDGED'"
            ).fetchone()[0]
            parent_sent = conn.execute(
                "SELECT COUNT(*) FROM parent_communications WHERE status IN ('SENT', 'ACKNOWLEDGED')"
            ).fetchone()[0]
            return {
                "total_students": total_students,
                "at_risk_students": at_risk_students,
                "total_faculty": total_faculty,
                "faculty_on_leave": faculty_on_leave,
                "pending_approvals": pending_approvals,
                "active_substitutions": active_substitutions,
                "parent_sent": parent_sent,
                "parent_acknowledged": parent_acks,
            }

    def list_students(self) -> list[dict[str, Any]]:
        self.ensure_initialized()
        with self._conn() as conn:
            rows = conn.execute(
                """
                SELECT s.*, u.full_name, u.email, u.preferred_language, u.phone,
                       ROUND(AVG(e.attendance_pct), 1) AS avg_attendance_pct,
                       ROUND(AVG(e.completion_pct), 1) AS avg_completion_pct
                FROM students s
                JOIN users u ON u.id = s.user_id
                LEFT JOIN enrollments e ON e.student_id = s.id
                GROUP BY s.id
                ORDER BY s.usn
                """
            ).fetchall()
            return [dict(r) for r in rows]

    def create_student(self, data: dict[str, Any]) -> dict[str, Any]:
        self.ensure_initialized()
        user_id = str(uuid.uuid4())
        student_id = str(uuid.uuid4())
        now_iso = _now_iso()
        with self._conn() as conn:
            conn.execute(
                """
                INSERT INTO users (id, email, password_hash, full_name, role, preferred_language, phone, created_at, updated_at)
                VALUES (?, ?, ?, ?, 'STUDENT', ?, ?, ?, ?)
                """,
                (
                    user_id,
                    data["email"],
                    hash_password("demo1234"),
                    data["full_name"],
                    data.get("preferred_language", "en"),
                    data.get("parent_phone"),
                    now_iso,
                    now_iso,
                ),
            )
            conn.execute(
                """
                INSERT INTO students (id, user_id, usn, dob, department, semester, section, parent_name, parent_phone, parent_email, gpa, risk_level, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 7.50, 'LOW', ?)
                """,
                (
                    student_id,
                    user_id,
                    data["usn"],
                    data["dob"],
                    data["department"],
                    data["semester"],
                    data["section"],
                    data["parent_name"],
                    data["parent_phone"],
                    data["parent_email"],
                    now_iso,
                ),
            )
            matching_courses = conn.execute(
                "SELECT id FROM courses WHERE semester = ? AND section = ?",
                (data["semester"], data["section"]),
            ).fetchall()
            for mc in matching_courses:
                conn.execute(
                    """
                    INSERT INTO enrollments (id, student_id, course_id, completion_pct, internal_score, attendance_pct, status)
                    VALUES (?, ?, ?, 0.0, 0.0, 100.0, 'ACTIVE')
                    """,
                    (str(uuid.uuid4()), student_id, mc["id"]),
                )
                assigns = conn.execute("SELECT id FROM assignments WHERE course_id = ?", (mc["id"],)).fetchall()
                for a in assigns:
                    conn.execute(
                        "INSERT OR IGNORE INTO submissions (id, assignment_id, student_id, status) VALUES (?, ?, ?, 'NOT_STARTED')",
                        (str(uuid.uuid4()), a["id"], student_id),
                    )
            return _row_to_dict(
                conn.execute(
                    """
                    SELECT s.*, u.full_name, u.email, u.preferred_language
                    FROM students s JOIN users u ON u.id = s.user_id WHERE s.id = ?
                    """,
                    (student_id,),
                ).fetchone()
            ) or {}

    def list_faculty(self) -> list[dict[str, Any]]:
        self.ensure_initialized()
        with self._conn() as conn:
            rows = conn.execute(
                """
                SELECT f.*, u.full_name, u.email, u.preferred_language, u.phone
                FROM faculty f
                JOIN users u ON u.id = f.user_id
                ORDER BY f.employee_id
                """
            ).fetchall()
            res = []
            for r in rows:
                d = dict(r)
                d["is_on_leave"] = bool(d["is_on_leave"])
                d["subjects_qualified"] = _parse_json(d["subjects_qualified"], [])
                res.append(d)
            return res

    def create_faculty(self, data: dict[str, Any]) -> dict[str, Any]:
        self.ensure_initialized()
        user_id = str(uuid.uuid4())
        faculty_id = str(uuid.uuid4())
        now_iso = _now_iso()
        with self._conn() as conn:
            conn.execute(
                """
                INSERT INTO users (id, email, password_hash, full_name, role, preferred_language, created_at, updated_at)
                VALUES (?, ?, ?, ?, 'FACULTY', ?, ?, ?)
                """,
                (
                    user_id,
                    data["email"],
                    hash_password("demo1234"),
                    data["full_name"],
                    data.get("preferred_language", "en"),
                    now_iso,
                    now_iso,
                ),
            )
            conn.execute(
                """
                INSERT INTO faculty (id, user_id, employee_id, department, designation, is_on_leave, max_daily_periods, subjects_qualified, created_at)
                VALUES (?, ?, ?, ?, ?, 0, ?, ?, ?)
                """,
                (
                    faculty_id,
                    user_id,
                    data["employee_id"],
                    data["department"],
                    data.get("designation", "Assistant Professor"),
                    data.get("max_daily_periods", 4),
                    json.dumps(data.get("subjects_qualified", [])),
                    now_iso,
                ),
            )
            return {
                "id": faculty_id,
                "user_id": user_id,
                "full_name": data["full_name"],
                "email": data["email"],
                "employee_id": data["employee_id"],
                "department": data["department"],
                "designation": data.get("designation", "Assistant Professor"),
                "is_on_leave": False,
                "max_daily_periods": data.get("max_daily_periods", 4),
                "subjects_qualified": data.get("subjects_qualified", []),
            }

    def list_courses(self) -> list[dict[str, Any]]:
        self.ensure_initialized()
        with self._conn() as conn:
            rows = conn.execute(
                """
                SELECT c.*, u.full_name AS faculty_name, f.employee_id AS faculty_employee_id,
                       COUNT(DISTINCT e.student_id) AS enrolled_count
                FROM courses c
                JOIN faculty f ON f.id = c.faculty_id
                JOIN users u ON u.id = f.user_id
                LEFT JOIN enrollments e ON e.course_id = c.id
                GROUP BY c.id
                ORDER BY c.semester, c.section, c.code
                """
            ).fetchall()
            return [dict(r) for r in rows]

    def create_course(self, data: dict[str, Any]) -> dict[str, Any]:
        self.ensure_initialized()
        course_id = str(uuid.uuid4())
        now_iso = _now_iso()
        with self._conn() as conn:
            conn.execute(
                """
                INSERT INTO courses (id, code, title, department, semester, section, faculty_id, credits, description, color_theme, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    course_id,
                    data["code"],
                    data["title"],
                    data["department"],
                    data["semester"],
                    data["section"],
                    data["faculty_id"],
                    data.get("credits", 4),
                    data.get("description", ""),
                    data.get("color_theme", "indigo"),
                    now_iso,
                ),
            )
            students = conn.execute(
                "SELECT id FROM students WHERE semester = ? AND section = ?",
                (data["semester"], data["section"]),
            ).fetchall()
            for s in students:
                conn.execute(
                    "INSERT OR IGNORE INTO enrollments (id, student_id, course_id) VALUES (?, ?, ?)",
                    (str(uuid.uuid4()), s["id"], course_id),
                )
            return {
                "id": course_id,
                **data,
                "enrolled_count": len(students),
            }

    def list_timetable(
        self,
        semester: Optional[int] = None,
        section: Optional[str] = None,
        day_of_week: Optional[str] = None,
    ) -> list[dict[str, Any]]:
        self.ensure_initialized()
        with self._conn() as conn:
            sql = """
                SELECT t.*, c.code AS course_code, c.title AS course_title, c.color_theme,
                       u_orig.full_name AS faculty_name, f_orig.is_on_leave AS faculty_on_leave,
                       u_sub.full_name AS substitute_faculty_name
                FROM timetable t
                JOIN courses c ON c.id = t.course_id
                JOIN faculty f_orig ON f_orig.id = t.faculty_id
                JOIN users u_orig ON u_orig.id = f_orig.user_id
                LEFT JOIN faculty f_sub ON f_sub.id = t.substitute_faculty_id
                LEFT JOIN users u_sub ON u_sub.id = f_sub.user_id
                WHERE 1=1
            """
            params: list[Any] = []
            if semester is not None:
                sql += " AND t.semester = ?"
                params.append(semester)
            if section:
                sql += " AND t.section = ?"
                params.append(section)
            if day_of_week:
                sql += " AND t.day_of_week = ?"
                params.append(day_of_week.upper())
            sql += " ORDER BY CASE t.day_of_week WHEN 'MONDAY' THEN 1 WHEN 'TUESDAY' THEN 2 WHEN 'WEDNESDAY' THEN 3 WHEN 'THURSDAY' THEN 4 WHEN 'FRIDAY' THEN 5 ELSE 6 END, t.period_number"
            rows = conn.execute(sql, params).fetchall()
            return [
                {
                    **dict(r),
                    "is_substituted": bool(r["is_substituted"]),
                    "faculty_on_leave": bool(r["faculty_on_leave"]),
                }
                for r in rows
            ]

    def upsert_timetable(self, data: dict[str, Any]) -> dict[str, Any]:
        self.ensure_initialized()
        day = data["day_of_week"].upper()
        with self._conn() as conn:
            existing = conn.execute(
                "SELECT id FROM timetable WHERE semester = ? AND section = ? AND day_of_week = ? AND period_number = ?",
                (data["semester"], data["section"], day, data["period_number"]),
            ).fetchone()
            if existing:
                tt_id = existing["id"]
                conn.execute(
                    """
                    UPDATE timetable
                    SET course_id = ?, faculty_id = ?, start_time = ?, end_time = ?, room = ?,
                        is_substituted = 0, substitute_faculty_id = NULL, substitution_date = NULL
                    WHERE id = ?
                    """,
                    (data["course_id"], data["faculty_id"], data["start_time"], data["end_time"], data["room"], tt_id),
                )
            else:
                tt_id = str(uuid.uuid4())
                conn.execute(
                    """
                    INSERT INTO timetable (id, course_id, faculty_id, day_of_week, period_number, start_time, end_time, room, semester, section)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        tt_id,
                        data["course_id"],
                        data["faculty_id"],
                        day,
                        data["period_number"],
                        data["start_time"],
                        data["end_time"],
                        data["room"],
                        data["semester"],
                        data["section"],
                    ),
                )
            return {"id": tt_id, **data, "day_of_week": day}

    def list_events(self) -> list[dict[str, Any]]:
        self.ensure_initialized()
        with self._conn() as conn:
            rows = conn.execute(
                """
                SELECT ev.*, c.code AS course_code, c.title AS course_title
                FROM events ev
                LEFT JOIN courses c ON c.id = ev.course_id
                ORDER BY ev.start_time ASC
                """
            ).fetchall()
            return [{**dict(r), "is_live": bool(r["is_live"])} for r in rows]

    def create_event(self, data: dict[str, Any], created_by: Optional[str]) -> dict[str, Any]:
        self.ensure_initialized()
        event_id = str(uuid.uuid4())
        now_iso = _now_iso()
        with self._conn() as conn:
            conn.execute(
                """
                INSERT INTO events (id, title, description, event_type, course_id, start_time, end_time, location, is_live, created_by, created_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    event_id,
                    data["title"],
                    data.get("description", ""),
                    data["event_type"],
                    data.get("course_id"),
                    data["start_time"],
                    data["end_time"],
                    data.get("location", "Campus"),
                    1 if data.get("is_live") else 0,
                    created_by,
                    now_iso,
                ),
            )
            # Notify enrolled students
            if data.get("course_id"):
                students = conn.execute(
                    "SELECT s.user_id FROM enrollments e JOIN students s ON s.id = e.student_id WHERE e.course_id = ?",
                    (data["course_id"],),
                ).fetchall()
            else:
                students = conn.execute("SELECT user_id FROM students").fetchall()
            for st in students:
                conn.execute(
                    """
                    INSERT INTO notifications (id, user_id, title, message, category, link_url, is_read, created_at)
                    VALUES (?, ?, ?, ?, 'EVENT', '/student?tab=calendar', 0, ?)
                    """,
                    (str(uuid.uuid4()), st["user_id"], data["title"], data.get("description", "New campus calendar event"), now_iso),
                )
        return {"id": event_id, **data, "created_at": now_iso}

    # -------------------------------------------------------------------------
    # AGENT TELEMETRY, APPROVALS, PARENT COMMS & AUDIT LOGS
    # -------------------------------------------------------------------------
    def get_student_telemetry(self, student_id: str) -> dict[str, Any]:
        self.ensure_initialized()
        with self._conn() as conn:
            student = _row_to_dict(
                conn.execute(
                    """
                    SELECT s.*, u.full_name, u.email, u.preferred_language
                    FROM students s JOIN users u ON u.id = s.user_id
                    WHERE s.id = ?
                    """,
                    (student_id,),
                ).fetchone()
            )
            if not student:
                raise ValueError(f"Student {student_id} not found")

            enrollments = conn.execute(
                """
                SELECT e.*, c.code AS course_code, c.title AS course_title, c.faculty_id,
                       u.full_name AS faculty_name, f.user_id AS faculty_user_id
                FROM enrollments e
                JOIN courses c ON c.id = e.course_id
                JOIN faculty f ON f.id = c.faculty_id
                JOIN users u ON u.id = f.user_id
                WHERE e.student_id = ?
                ORDER BY c.code
                """,
                (student_id,),
            ).fetchall()

            course_details = []
            max_streak = 0
            for e in enrollments:
                att_rows = conn.execute(
                    """
                    SELECT date, period_number, status, remarks
                    FROM attendance
                    WHERE student_id = ? AND course_id = ?
                    ORDER BY date DESC, period_number DESC
                    LIMIT 12
                    """,
                    (student_id, e["course_id"]),
                ).fetchall()
                streak = 0
                for ar in att_rows:
                    if ar["status"] == "ABSENT":
                        streak += 1
                    else:
                        break
                max_streak = max(max_streak, streak)

                subs = conn.execute(
                    """
                    SELECT a.id AS assignment_id, a.title, a.due_date, a.max_marks,
                           COALESCE(sub.status, 'NOT_STARTED') AS status, sub.score
                    FROM assignments a
                    LEFT JOIN submissions sub ON sub.assignment_id = a.id AND sub.student_id = ?
                    WHERE a.course_id = ?
                    ORDER BY a.due_date ASC
                    """,
                    (student_id, e["course_id"]),
                ).fetchall()

                course_details.append({
                    **dict(e),
                    "consecutive_absences": streak,
                    "recent_attendance": [dict(ar) for ar in att_rows],
                    "assignments": [dict(sb) for sb in subs],
                })

            behaviors = conn.execute(
                """
                SELECT b.*, c.code AS course_code, u.full_name AS logged_by_name
                FROM student_behavior_logs b
                LEFT JOIN courses c ON c.id = b.course_id
                JOIN faculty f ON f.id = b.logged_by
                JOIN users u ON u.id = f.user_id
                WHERE b.student_id = ?
                ORDER BY b.created_at DESC
                LIMIT 10
                """,
                (student_id,),
            ).fetchall()

            return {
                "student": student,
                "enrollments": course_details,
                "max_consecutive_absences": max_streak,
                "behavior_logs": [dict(b) for b in behaviors],
            }

    def get_faculty_timetable_and_candidates(self, faculty_id: str, day_of_week: Optional[str] = None) -> dict[str, Any]:
        self.ensure_initialized()
        day = (day_of_week or date.today().strftime("%A")).upper()
        if day in ("SATURDAY", "SUNDAY"):
            day = "FRIDAY"

        with self._conn() as conn:
            target_fac = _row_to_dict(
                conn.execute(
                    """
                    SELECT f.*, u.full_name, u.email
                    FROM faculty f JOIN users u ON u.id = f.user_id
                    WHERE f.id = ?
                    """,
                    (faculty_id,),
                ).fetchone()
            )
            if not target_fac:
                raise ValueError("Faculty not found")
            target_fac["is_on_leave"] = bool(target_fac["is_on_leave"])
            target_fac["subjects_qualified"] = _parse_json(target_fac["subjects_qualified"], [])

            affected_slots = conn.execute(
                """
                SELECT t.*, c.code AS course_code, c.title AS course_title, c.department
                FROM timetable t
                JOIN courses c ON c.id = t.course_id
                WHERE t.faculty_id = ? AND t.day_of_week = ?
                ORDER BY t.period_number
                """,
                (faculty_id, day),
            ).fetchall()

            all_dept_faculty = conn.execute(
                """
                SELECT f.*, u.full_name, u.email
                FROM faculty f
                JOIN users u ON u.id = f.user_id
                WHERE f.department = ? AND f.id != ?
                """,
                (target_fac["department"], faculty_id),
            ).fetchall()

            candidates = []
            for cand in all_dept_faculty:
                cd = dict(cand)
                cd["is_on_leave"] = bool(cd["is_on_leave"])
                cd["subjects_qualified"] = _parse_json(cd["subjects_qualified"], [])
                busy_rows = conn.execute(
                    """
                    SELECT period_number FROM timetable
                    WHERE (faculty_id = ? OR (is_substituted = 1 AND substitute_faculty_id = ?))
                      AND day_of_week = ?
                    """,
                    (cand["id"], cand["id"], day),
                ).fetchall()
                busy_periods = sorted({int(r["period_number"]) for r in busy_rows})
                cd["busy_periods"] = busy_periods
                cd["current_daily_periods"] = len(busy_periods)
                candidates.append(cd)

            return {
                "day_of_week": day,
                "leave_faculty": target_fac,
                "affected_slots": [dict(s) for s in affected_slots],
                "candidate_faculty": candidates,
            }

    def get_assignments_due_within(self, hours: int = 48) -> list[dict[str, Any]]:
        self.ensure_initialized()
        now = datetime.now(timezone.utc)
        cutoff = now + timedelta(hours=hours)
        with self._conn() as conn:
            rows = conn.execute(
                """
                SELECT a.*, c.code AS course_code, c.title AS course_title, c.faculty_id, u.full_name AS faculty_name
                FROM assignments a
                JOIN courses c ON c.id = a.course_id
                JOIN faculty f ON f.id = c.faculty_id
                JOIN users u ON u.id = f.user_id
                WHERE a.is_published = 1
                ORDER BY a.due_date ASC
                """
            ).fetchall()
            results = []
            for r in rows:
                try:
                    due_dt = datetime.fromisoformat(r["due_date"].replace("Z", "+00:00"))
                    if due_dt.tzinfo is None:
                        due_dt = due_dt.replace(tzinfo=timezone.utc)
                except Exception:
                    continue
                if now <= due_dt <= cutoff:
                    subs = conn.execute(
                        """
                        SELECT sub.status, sub.student_id, s.usn, u.id AS user_id, u.full_name AS student_name
                        FROM submissions sub
                        JOIN students s ON s.id = sub.student_id
                        JOIN users u ON u.id = s.user_id
                        WHERE sub.assignment_id = ?
                        """,
                        (r["id"],),
                    ).fetchall()
                    total = len(subs)
                    completed = sum(1 for s in subs if s["status"] in ("SUBMITTED", "GRADED"))
                    pct = round((completed / total) * 100.0, 1) if total > 0 else 100.0
                    pending_students = [dict(s) for s in subs if s["status"] not in ("SUBMITTED", "GRADED")]
                    hours_left = round((due_dt - now).total_seconds() / 3600.0, 1)
                    results.append({
                        **dict(r),
                        "hours_left": hours_left,
                        "total_students": total,
                        "completed_count": completed,
                        "completion_pct": pct,
                        "pending_students": pending_students,
                    })
            return results

    def create_agent_approval(
        self,
        agent_type: str,
        category: str,
        title: str,
        target_role: str = "ADMIN",
        assigned_to_user_id: Optional[str] = None,
        student_id: Optional[str] = None,
        faculty_id: Optional[str] = None,
        course_id: Optional[str] = None,
        reasoning_trace: Optional[list[str]] = None,
        confidence_score: float = 0.92,
        payload: Optional[dict[str, Any]] = None,
        draft_message_en: str = "",
        draft_message_local: str = "",
        target_language: str = "en",
        stage_parent_comm: bool = False,
        comm_type: str = "INTERVENTION_ALERT",
    ) -> dict[str, Any]:
        self.ensure_initialized()
        approval_id = str(uuid.uuid4())
        now_iso = _now_iso()
        trace = reasoning_trace or []
        pl = payload or {}
        audit = [{"timestamp": now_iso, "event": f"STAGED_BY_{agent_type}"}]

        with self._conn() as conn:
            if not assigned_to_user_id and target_role == "ADMIN":
                admin_row = conn.execute("SELECT id FROM users WHERE role = 'ADMIN' LIMIT 1").fetchone()
                if admin_row:
                    assigned_to_user_id = admin_row["id"]

            conn.execute(
                """
                INSERT INTO agent_approvals (
                    id, agent_type, category, title, target_role, assigned_to_user_id,
                    student_id, faculty_id, course_id, reasoning_trace, confidence_score,
                    payload, draft_message_en, draft_message_local, target_language,
                    status, audit_log, created_at
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'PENDING_APPROVAL', ?, ?)
                """,
                (
                    approval_id,
                    agent_type,
                    category,
                    title,
                    target_role,
                    assigned_to_user_id,
                    student_id,
                    faculty_id,
                    course_id,
                    json.dumps(trace),
                    confidence_score,
                    json.dumps(pl),
                    draft_message_en,
                    draft_message_local,
                    target_language,
                    json.dumps(audit),
                    now_iso,
                ),
            )

            comm_record = None
            if stage_parent_comm and student_id:
                st = conn.execute(
                    "SELECT parent_phone, parent_email FROM students WHERE id = ?",
                    (student_id,),
                ).fetchone()
                if st:
                    comm_id = str(uuid.uuid4())
                    token = f"ack-{secrets.token_urlsafe(12)}"
                    conn.execute(
                        """
                        INSERT INTO parent_communications (
                            id, student_id, approval_id, communication_type, channel, language,
                            message_en, message_local, recipient_phone, recipient_email,
                            ack_token, status, created_at
                        )
                        VALUES (?, ?, ?, ?, 'WHATSAPP', ?, ?, ?, ?, ?, ?, 'STAGED', ?)
                        """,
                        (
                            comm_id,
                            student_id,
                            approval_id,
                            comm_type,
                            target_language,
                            draft_message_en,
                            draft_message_local,
                            st["parent_phone"],
                            st["parent_email"],
                            token,
                            now_iso,
                        ),
                    )
                    comm_record = {"id": comm_id, "ack_token": token, "status": "STAGED"}

        return {
            "id": approval_id,
            "agent_type": agent_type,
            "category": category,
            "title": title,
            "target_role": target_role,
            "status": "PENDING_APPROVAL",
            "confidence_score": confidence_score,
            "reasoning_trace": trace,
            "payload": pl,
            "draft_message_en": draft_message_en,
            "draft_message_local": draft_message_local,
            "target_language": target_language,
            "parent_communication": comm_record,
            "created_at": now_iso,
        }

    def list_approvals(
        self,
        category: Optional[str] = None,
        status: Optional[str] = None,
        target_role: Optional[str] = None,
        faculty_user_id: Optional[str] = None,
        faculty_id: Optional[str] = None,
    ) -> list[dict[str, Any]]:
        self.ensure_initialized()
        with self._conn() as conn:
            sql = """
                SELECT a.*,
                       u_st.full_name AS student_name, st.usn AS student_usn, st.parent_name, st.parent_phone,
                       u_fac.full_name AS faculty_name,
                       c.code AS course_code, c.title AS course_title,
                       pc.ack_token, pc.status AS comm_status, pc.acknowledged_at, pc.parent_feedback_note
                FROM agent_approvals a
                LEFT JOIN students st ON st.id = a.student_id
                LEFT JOIN users u_st ON u_st.id = st.user_id
                LEFT JOIN faculty fac ON fac.id = a.faculty_id
                LEFT JOIN users u_fac ON u_fac.id = fac.user_id
                LEFT JOIN courses c ON c.id = a.course_id
                LEFT JOIN parent_communications pc ON pc.approval_id = a.id
                WHERE 1=1
            """
            params: list[Any] = []
            if category and category != "ALL":
                if category == "INTERVENTION":
                    sql += " AND a.category IN ('INTERVENTION_ALERT', 'DEADLINE_ALERT')"
                else:
                    sql += " AND a.category = ?"
                    params.append(category)
            if status and status != "ALL":
                sql += " AND a.status = ?"
                params.append(status)
            if target_role:
                sql += " AND a.target_role = ?"
                params.append(target_role)
            if faculty_user_id and faculty_id:
                sql += " AND (a.assigned_to_user_id = ? OR a.faculty_id = ? OR (a.target_role = 'FACULTY' AND a.course_id IN (SELECT id FROM courses WHERE faculty_id = ?)))"
                params.extend([faculty_user_id, faculty_id, faculty_id])

            sql += " ORDER BY CASE WHEN a.status = 'PENDING_APPROVAL' THEN 0 ELSE 1 END, a.created_at DESC"
            rows = conn.execute(sql, params).fetchall()
            res = []
            for r in rows:
                d = dict(r)
                d["reasoning_trace"] = _parse_json(d["reasoning_trace"], [])
                d["payload"] = _parse_json(d["payload"], {})
                d["audit_log"] = _parse_json(d["audit_log"], [])
                res.append(d)
            return res

    def get_approval(self, approval_id: str) -> Optional[dict[str, Any]]:
        self.ensure_initialized()
        with self._conn() as conn:
            row = conn.execute(
                """
                SELECT a.*, pc.id AS parent_comm_id, pc.ack_token
                FROM agent_approvals a
                LEFT JOIN parent_communications pc ON pc.approval_id = a.id
                WHERE a.id = ?
                """,
                (approval_id,),
            ).fetchone()
            if not row:
                return None
            d = dict(row)
            d["reasoning_trace"] = _parse_json(d["reasoning_trace"], [])
            d["payload"] = _parse_json(d["payload"], {})
            d["audit_log"] = _parse_json(d["audit_log"], [])
            return d

    def approve_and_execute(
        self,
        approval_id: str,
        reviewer_user_id: str,
        reviewer_role: str,
        draft_message_en: Optional[str] = None,
        draft_message_local: Optional[str] = None,
        review_note: Optional[str] = None,
        substitution_overrides: Optional[list[dict[str, Any]]] = None,
    ) -> dict[str, Any]:
        self.ensure_initialized()
        now_iso = _now_iso()
        with self._conn() as conn:
            appr = conn.execute("SELECT * FROM agent_approvals WHERE id = ?", (approval_id,)).fetchone()
            if not appr:
                raise ValueError("Approval request not found")

            appr_dict = dict(appr)
            msg_en = draft_message_en if draft_message_en is not None else appr_dict["draft_message_en"]
            msg_local = draft_message_local if draft_message_local is not None else appr_dict["draft_message_local"]
            audit_trail = _parse_json(appr_dict["audit_log"], [])
            audit_trail.append({
                "timestamp": now_iso,
                "event": f"APPROVED_AND_EXECUTED_BY_{reviewer_role}",
                "reviewer_user_id": reviewer_user_id,
                "note": review_note or "Approved via HITL Console",
            })
            payload = _parse_json(appr_dict["payload"], {})

            executed_actions: dict[str, Any] = {}

            if appr_dict["category"] in ("INTERVENTION_ALERT", "MONTHLY_DIGEST", "DEADLINE_ALERT"):
                comm = conn.execute(
                    "SELECT * FROM parent_communications WHERE approval_id = ?",
                    (approval_id,),
                ).fetchone()
                if comm:
                    conn.execute(
                        """
                        UPDATE parent_communications
                        SET message_en = ?, message_local = ?, status = 'SENT', sent_at = ?
                        WHERE id = ?
                        """,
                        (msg_en, msg_local, now_iso, comm["id"]),
                    )
                    executed_actions["parent_communication_id"] = comm["id"]
                    executed_actions["ack_token"] = comm["ack_token"]
                    executed_actions["magic_link"] = f"/parent-ack?token={comm['ack_token']}"
                elif appr_dict["student_id"]:
                    st = conn.execute(
                        "SELECT parent_phone, parent_email FROM students WHERE id = ?",
                        (appr_dict["student_id"],),
                    ).fetchone()
                    if st:
                        comm_id = str(uuid.uuid4())
                        token = f"ack-{secrets.token_urlsafe(12)}"
                        comm_type = (
                            "MONTHLY_DIGEST"
                            if appr_dict["category"] == "MONTHLY_DIGEST"
                            else ("DEADLINE_NUDGE" if appr_dict["category"] == "DEADLINE_ALERT" else "INTERVENTION_ALERT")
                        )
                        conn.execute(
                            """
                            INSERT INTO parent_communications (
                                id, student_id, approval_id, communication_type, channel, language,
                                message_en, message_local, recipient_phone, recipient_email,
                                ack_token, status, sent_at, created_at
                            )
                            VALUES (?, ?, ?, ?, 'WHATSAPP', ?, ?, ?, ?, ?, ?, 'SENT', ?, ?)
                            """,
                            (
                                comm_id,
                                appr_dict["student_id"],
                                approval_id,
                                comm_type,
                                appr_dict["target_language"],
                                msg_en,
                                msg_local,
                                st["parent_phone"],
                                st["parent_email"],
                                token,
                                now_iso,
                                now_iso,
                            ),
                        )
                        executed_actions["parent_communication_id"] = comm_id
                        executed_actions["ack_token"] = token
                        executed_actions["magic_link"] = f"/parent-ack?token={token}"

            elif appr_dict["category"] == "SMART_SUBSTITUTION":
                plan = substitution_overrides or payload.get("substitutions", [])
                sub_date = payload.get("leave_date") or date.today().isoformat()
                applied = []
                for slot in plan:
                    tt_id = slot.get("timetable_id")
                    sub_fac_id = slot.get("substitute_faculty_id")
                    if tt_id and sub_fac_id:
                        conn.execute(
                            """
                            UPDATE timetable
                            SET substitute_faculty_id = ?, is_substituted = 1, substitution_date = ?
                            WHERE id = ?
                            """,
                            (sub_fac_id, sub_date, tt_id),
                        )
                        applied.append({"timetable_id": tt_id, "substitute_faculty_id": sub_fac_id})
                payload["substitutions"] = plan
                executed_actions["applied_substitutions"] = applied

                # Notify enrolled students of affected timetable slots
                for slot in plan:
                    course_id = slot.get("course_id")
                    sub_name = slot.get("substitute_faculty_name", "Assigned Faculty")
                    course_code = slot.get("course_code", "Course")
                    if course_id:
                        sts = conn.execute(
                            "SELECT s.user_id FROM enrollments e JOIN students s ON s.id = e.student_id WHERE e.course_id = ?",
                            (course_id,),
                        ).fetchall()
                        for s_row in sts:
                            conn.execute(
                                """
                                INSERT INTO notifications (id, user_id, title, message, category, link_url, is_read, created_at)
                                VALUES (?, ?, ?, ?, 'SUBSTITUTION', '/student?tab=timetable', 0, ?)
                                """,
                                (
                                    str(uuid.uuid4()),
                                    s_row["user_id"],
                                    f"Class Substitution: {course_code}",
                                    f"Period {slot.get('period_number', '')} ({slot.get('start_time', '')}) will be handled by {sub_name}.",
                                    now_iso,
                                ),
                            )

            conn.execute(
                """
                UPDATE agent_approvals
                SET status = 'APPROVED', draft_message_en = ?, draft_message_local = ?,
                    payload = ?, reviewed_by = ?, reviewed_at = ?, review_note = ?, audit_log = ?
                WHERE id = ?
                """,
                (
                    msg_en,
                    msg_local,
                    json.dumps(payload),
                    reviewer_user_id,
                    now_iso,
                    review_note or "Approved & Executed",
                    json.dumps(audit_trail),
                    approval_id,
                ),
            )

            conn.execute(
                """
                INSERT INTO audit_logs (id, actor_user_id, actor_role, action, entity_type, entity_id, details, created_at)
                VALUES (?, ?, ?, ?, 'agent_approvals', ?, ?, ?)
                """,
                (
                    str(uuid.uuid4()),
                    reviewer_user_id,
                    reviewer_role,
                    f"APPROVE_{appr_dict['category']}",
                    approval_id,
                    json.dumps(executed_actions),
                    now_iso,
                ),
            )

            return {
                "approval_id": approval_id,
                "status": "APPROVED",
                "category": appr_dict["category"],
                "executed_actions": executed_actions,
                "reviewed_at": now_iso,
            }

    def reject_approval(
        self,
        approval_id: str,
        reviewer_user_id: str,
        reviewer_role: str,
        review_note: Optional[str] = None,
    ) -> dict[str, Any]:
        self.ensure_initialized()
        now_iso = _now_iso()
        with self._conn() as conn:
            appr = conn.execute("SELECT * FROM agent_approvals WHERE id = ?", (approval_id,)).fetchone()
            if not appr:
                raise ValueError("Approval request not found")
            audit_trail = _parse_json(appr["audit_log"], [])
            audit_trail.append({
                "timestamp": now_iso,
                "event": f"REJECTED_BY_{reviewer_role}",
                "reviewer_user_id": reviewer_user_id,
                "note": review_note or "Rejected by reviewer",
            })
            conn.execute(
                """
                UPDATE agent_approvals
                SET status = 'REJECTED', reviewed_by = ?, reviewed_at = ?, review_note = ?, audit_log = ?
                WHERE id = ?
                """,
                (reviewer_user_id, now_iso, review_note or "Rejected", json.dumps(audit_trail), approval_id),
            )
            conn.execute(
                "UPDATE parent_communications SET status = 'FAILED' WHERE approval_id = ? AND status = 'STAGED'",
                (approval_id,),
            )
            conn.execute(
                """
                INSERT INTO audit_logs (id, actor_user_id, actor_role, action, entity_type, entity_id, details, created_at)
                VALUES (?, ?, ?, ?, 'agent_approvals', ?, ?, ?)
                """,
                (
                    str(uuid.uuid4()),
                    reviewer_user_id,
                    reviewer_role,
                    f"REJECT_{appr['category']}",
                    approval_id,
                    json.dumps({"review_note": review_note or "Rejected"}),
                    now_iso,
                ),
            )
            return {"approval_id": approval_id, "status": "REJECTED", "reviewed_at": now_iso}

    def list_parent_communications(self) -> list[dict[str, Any]]:
        self.ensure_initialized()
        with self._conn() as conn:
            rows = conn.execute(
                """
                SELECT pc.*, u.full_name AS student_name, s.usn, s.parent_name
                FROM parent_communications pc
                JOIN students s ON s.id = pc.student_id
                JOIN users u ON u.id = s.user_id
                ORDER BY pc.created_at DESC
                """
            ).fetchall()
            return [{**dict(r), "callback_requested": bool(r["callback_requested"])} for r in rows]

    def get_parent_ack_by_token(self, token: str) -> Optional[dict[str, Any]]:
        self.ensure_initialized()
        with self._conn() as conn:
            row = conn.execute(
                """
                SELECT pc.*, u.full_name AS student_name, s.usn, s.department, s.semester, s.section, s.parent_name
                FROM parent_communications pc
                JOIN students s ON s.id = pc.student_id
                JOIN users u ON u.id = s.user_id
                WHERE pc.ack_token = ?
                """,
                (token,),
            ).fetchone()
            if not row:
                return None
            d = dict(row)
            d["callback_requested"] = bool(d["callback_requested"])
            return d

    def submit_parent_ack(self, token: str, feedback_note: Optional[str], callback_requested: bool) -> dict[str, Any]:
        self.ensure_initialized()
        now_iso = _now_iso()
        with self._conn() as conn:
            comm = conn.execute(
                "SELECT * FROM parent_communications WHERE ack_token = ?",
                (token,),
            ).fetchone()
            if not comm:
                raise ValueError("Invalid or expired acknowledgment link")

            conn.execute(
                """
                UPDATE parent_communications
                SET status = 'ACKNOWLEDGED',
                    sent_at = COALESCE(sent_at, ?),
                    acknowledged_at = ?,
                    parent_feedback_note = ?,
                    callback_requested = ?
                WHERE id = ?
                """,
                (now_iso, now_iso, feedback_note, 1 if callback_requested else 0, comm["id"]),
            )
            conn.execute(
                """
                INSERT INTO audit_logs (id, actor_user_id, actor_role, action, entity_type, entity_id, details, created_at)
                VALUES (?, NULL, 'PARENT_MAGIC_LINK', 'PARENT_ACKNOWLEDGED', 'parent_communications', ?, ?, ?)
                """,
                (
                    str(uuid.uuid4()),
                    comm["id"],
                    json.dumps({"callback_requested": callback_requested, "has_note": bool(feedback_note)}),
                    now_iso,
                ),
            )
            # Notify admin of parent acknowledgment
            admin = conn.execute("SELECT id FROM users WHERE role = 'ADMIN' LIMIT 1").fetchone()
            if admin:
                conn.execute(
                    """
                    INSERT INTO notifications (id, user_id, title, message, category, link_url, is_read, created_at)
                    VALUES (?, ?, ?, ?, 'PARENT_ACK', '/admin', 0, ?)
                    """,
                    (
                        str(uuid.uuid4()),
                        admin["id"],
                        "Parent Receipt Acknowledged",
                        f"Parent acknowledged message ({comm['communication_type']}). Callback requested: {'Yes' if callback_requested else 'No'}.",
                        now_iso,
                    ),
                )
        return self.get_parent_ack_by_token(token) or {}

    def list_audit_logs(self, limit: int = 50) -> list[dict[str, Any]]:
        self.ensure_initialized()
        with self._conn() as conn:
            rows = conn.execute(
                """
                SELECT al.*, u.full_name AS actor_name
                FROM audit_logs al
                LEFT JOIN users u ON u.id = al.actor_user_id
                ORDER BY al.created_at DESC
                LIMIT ?
                """,
                (limit,),
            ).fetchall()
            return [{**dict(r), "details": _parse_json(r["details"], {})} for r in rows]


_repo_instance: Optional[CampusRepository] = None


def get_repository() -> CampusRepository:
    global _repo_instance
    if _repo_instance is None:
        _repo_instance = CampusRepository()
        _repo_instance.ensure_initialized()
    return _repo_instance
