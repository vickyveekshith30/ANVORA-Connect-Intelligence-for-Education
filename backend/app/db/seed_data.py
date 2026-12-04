from __future__ import annotations

import json
import sqlite3
from datetime import date, datetime, timedelta, timezone

from app.services.auth import DEMO_FIXED_HASH


def _iso(dt: datetime) -> str:
    return dt.astimezone(timezone.utc).isoformat()


def _date_offset(days: int) -> str:
    return (date.today() + timedelta(days=days)).isoformat()


def _build_course_attendance(
    student_id: str,
    course_id: str,
    period_number: int,
    faculty_id: str,
    total_sessions: int,
    absent_offsets: set[int],
    remarks_map: dict[int, str] | None = None,
) -> list[tuple[str, str, str, int, str, str, str | None]]:
    """Build deterministic attendance rows ordered oldest (-total_sessions) to newest (-1)."""
    rows: list[tuple[str, str, str, int, str, str, str | None]] = []
    remarks_map = remarks_map or {}
    for offset in range(-total_sessions, 0):
        status = "ABSENT" if offset in absent_offsets else "PRESENT"
        rows.append((
            student_id,
            course_id,
            _date_offset(offset),
            period_number,
            status,
            faculty_id,
            remarks_map.get(offset),
        ))
    return rows


def seed_sqlite_db(conn: sqlite3.Connection) -> None:
    cur = conn.cursor()
    existing = cur.execute("SELECT COUNT(*) FROM users").fetchone()[0]
    if existing > 0:
        return

    now = datetime.now(timezone.utc)

    # 1. Users (1 Admin, 3 Faculty, 6 Students; Parents do NOT have logins)
    users = [
        ("10000000-0000-0000-0000-000000000001", "admin@alvas.edu.in", DEMO_FIXED_HASH, "Dr. Kavitha Rao", "ADMIN", "en", None, "+91-98450-11001"),
        ("20000000-0000-0000-0000-000000000001", "rajeshwari.hegde@alvas.edu.in", DEMO_FIXED_HASH, "Prof. Rajeshwari Hegde", "FACULTY", "kn", None, "+91-98450-22001"),
        ("20000000-0000-0000-0000-000000000002", "vikramaditya.nair@alvas.edu.in", DEMO_FIXED_HASH, "Dr. Vikramaditya Nair", "FACULTY", "en", None, "+91-98450-22002"),
        ("20000000-0000-0000-0000-000000000003", "sneha.deshmukh@alvas.edu.in", DEMO_FIXED_HASH, "Prof. Sneha Deshmukh", "FACULTY", "hi", None, "+91-98450-22003"),
        ("30000000-0000-0000-0000-000000000001", "aarav.kulkarni@alvas.edu.in", DEMO_FIXED_HASH, "Aarav Kulkarni", "STUDENT", "kn", None, "+91-99001-33001"),
        ("30000000-0000-0000-0000-000000000002", "diya.menon@alvas.edu.in", DEMO_FIXED_HASH, "Diya Menon", "STUDENT", "en", None, "+91-99001-33002"),
        ("30000000-0000-0000-0000-000000000003", "rohan.shetty@alvas.edu.in", DEMO_FIXED_HASH, "Rohan Shetty", "STUDENT", "kn", None, "+91-99001-33003"),
        ("30000000-0000-0000-0000-000000000004", "ananya.sharma@alvas.edu.in", DEMO_FIXED_HASH, "Ananya Sharma", "STUDENT", "hi", None, "+91-99001-33004"),
        ("30000000-0000-0000-0000-000000000005", "karthik.kamath@alvas.edu.in", DEMO_FIXED_HASH, "Karthik Kamath", "STUDENT", "kn", None, "+91-99001-33005"),
        ("30000000-0000-0000-0000-000000000006", "neha.verma@alvas.edu.in", DEMO_FIXED_HASH, "Neha Verma", "STUDENT", "hi", None, "+91-99001-33006"),
    ]
    cur.executemany(
        """
        INSERT INTO users (id, email, password_hash, full_name, role, preferred_language, avatar_url, phone)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        """,
        users,
    )

    # 2. Students (6 CSE Semester 5 Section A students)
    students = [
        ("40000000-0000-0000-0000-000000000001", "30000000-0000-0000-0000-000000000001", "4AL23CS001", "2005-08-14", "Computer Science & Engineering", 5, "A", "Suresh Kulkarni", "+91-94480-77101", "suresh.kulkarni@example.com", 7.15, "HIGH"),
        ("40000000-0000-0000-0000-000000000002", "30000000-0000-0000-0000-000000000002", "4AL23CS014", "2005-11-02", "Computer Science & Engineering", 5, "A", "Meera Menon", "+91-94480-77102", "meera.menon@example.com", 9.12, "LOW"),
        ("40000000-0000-0000-0000-000000000003", "30000000-0000-0000-0000-000000000003", "4AL23CS028", "2005-03-19", "Computer Science & Engineering", 5, "A", "Prakash Shetty", "+91-94480-77103", "prakash.shetty@example.com", 6.68, "CRITICAL"),
        ("40000000-0000-0000-0000-000000000004", "30000000-0000-0000-0000-000000000004", "4AL23CS035", "2005-06-27", "Computer Science & Engineering", 5, "A", "Rajesh Sharma", "+91-94480-77104", "rajesh.sharma@example.com", 7.85, "MODERATE"),
        ("40000000-0000-0000-0000-000000000005", "30000000-0000-0000-0000-000000000005", "4AL23CS042", "2005-01-11", "Computer Science & Engineering", 5, "A", "Dinesh Kamath", "+91-94480-77105", "dinesh.kamath@example.com", 8.64, "LOW"),
        ("40000000-0000-0000-0000-000000000006", "30000000-0000-0000-0000-000000000006", "4AL23CS055", "2005-09-08", "Computer Science & Engineering", 5, "A", "Sunita Verma", "+91-94480-77106", "sunita.verma@example.com", 8.10, "LOW"),
    ]
    cur.executemany(
        """
        INSERT INTO students (id, user_id, usn, dob, department, semester, section, parent_name, parent_phone, parent_email, gpa, risk_level)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        students,
    )

    # 3. Faculty
    faculty = [
        ("50000000-0000-0000-0000-000000000001", "20000000-0000-0000-0000-000000000001", "FAC-CSE-101", "Computer Science & Engineering", "Associate Professor", 0, None, 4, json.dumps(["BCS501", "BCS503"])),
        ("50000000-0000-0000-0000-000000000002", "20000000-0000-0000-0000-000000000002", "FAC-CSE-102", "Computer Science & Engineering", "Professor & Lab Lead", 0, None, 4, json.dumps(["BCS502", "BCS501"])),
        ("50000000-0000-0000-0000-000000000003", "20000000-0000-0000-0000-000000000003", "FAC-CSE-103", "Computer Science & Engineering", "Assistant Professor", 0, None, 4, json.dumps(["BCS503", "BCS502", "BCS501"])),
    ]
    cur.executemany(
        """
        INSERT INTO faculty (id, user_id, employee_id, department, designation, is_on_leave, leave_date, max_daily_periods, subjects_qualified)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        faculty,
    )

    # 4. Courses (CSE Sem 5 Section A)
    courses = [
        ("60000000-0000-0000-0000-000000000001", "BCS501", "Software Engineering & Project Management", "Computer Science & Engineering", 5, "A", "50000000-0000-0000-0000-000000000001", 4, "Agile SDLC, system modeling, software testing, risk estimation, and DevOps delivery workflows.", "indigo"),
        ("60000000-0000-0000-0000-000000000002", "BCS502", "Computer Networks", "Computer Science & Engineering", 5, "A", "50000000-0000-0000-0000-000000000002", 4, "TCP/IP protocol suite, routing algorithms, congestion control, socket programming, and network security.", "amber"),
        ("60000000-0000-0000-0000-000000000003", "BCS503", "Theory of Computation", "Computer Science & Engineering", 5, "A", "50000000-0000-0000-0000-000000000003", 4, "Finite automata, regular expressions, context-free grammars, pushdown automata, and Turing machines.", "emerald"),
    ]
    cur.executemany(
        """
        INSERT INTO courses (id, code, title, department, semester, section, faculty_id, credits, description, color_theme)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        courses,
    )

    # 5. Enrollments (All 6 students across BCS501, BCS502, BCS503)
    enrollments = [
        # Aarav Kulkarni (avg att = 72.5%, 3 consec abs in BCS502)
        ("70000000-0000-0000-0000-000000000001", "40000000-0000-0000-0000-000000000001", "60000000-0000-0000-0000-000000000001", 50.0, 68.0, 87.5, "ACTIVE"),
        ("70000000-0000-0000-0000-000000000002", "40000000-0000-0000-0000-000000000001", "60000000-0000-0000-0000-000000000002", 33.33, 44.0, 70.0, "AT_RISK"),
        ("70000000-0000-0000-0000-000000000003", "40000000-0000-0000-0000-000000000001", "60000000-0000-0000-0000-000000000003", 50.0, 72.0, 60.0, "AT_RISK"),
        # Diya Menon (avg att = 91.2%, 0 consec abs)
        ("70000000-0000-0000-0000-000000000004", "40000000-0000-0000-0000-000000000002", "60000000-0000-0000-0000-000000000001", 100.0, 92.0, 90.91, "ACTIVE"),
        ("70000000-0000-0000-0000-000000000005", "40000000-0000-0000-0000-000000000002", "60000000-0000-0000-0000-000000000002", 66.67, 90.0, 91.67, "ACTIVE"),
        ("70000000-0000-0000-0000-000000000006", "40000000-0000-0000-0000-000000000002", "60000000-0000-0000-0000-000000000003", 100.0, 94.0, 90.91, "ACTIVE"),
        # Rohan Shetty (avg att = 66.0%, 4 consec abs in BCS502)
        ("70000000-0000-0000-0000-000000000007", "40000000-0000-0000-0000-000000000003", "60000000-0000-0000-0000-000000000001", 50.0, 56.0, 71.43, "AT_RISK"),
        ("70000000-0000-0000-0000-000000000008", "40000000-0000-0000-0000-000000000003", "60000000-0000-0000-0000-000000000002", 33.33, 38.0, 60.0, "AT_RISK"),
        ("70000000-0000-0000-0000-000000000009", "40000000-0000-0000-0000-000000000003", "60000000-0000-0000-0000-000000000003", 50.0, 58.0, 66.67, "AT_RISK"),
        # Ananya Sharma (avg att = 74.0%, 2 consec abs in BCS502)
        ("70000000-0000-0000-0000-000000000010", "40000000-0000-0000-0000-000000000004", "60000000-0000-0000-0000-000000000001", 100.0, 76.0, 77.78, "ACTIVE"),
        ("70000000-0000-0000-0000-000000000011", "40000000-0000-0000-0000-000000000004", "60000000-0000-0000-0000-000000000002", 33.33, 66.0, 72.73, "AT_RISK"),
        ("70000000-0000-0000-0000-000000000012", "40000000-0000-0000-0000-000000000004", "60000000-0000-0000-0000-000000000003", 50.0, 78.0, 71.43, "AT_RISK"),
        # Karthik Kamath (avg att = 86.5%, 0 consec abs)
        ("70000000-0000-0000-0000-000000000013", "40000000-0000-0000-0000-000000000005", "60000000-0000-0000-0000-000000000001", 100.0, 88.0, 87.5, "ACTIVE"),
        ("70000000-0000-0000-0000-000000000014", "40000000-0000-0000-0000-000000000005", "60000000-0000-0000-0000-000000000002", 66.67, 84.0, 84.62, "ACTIVE"),
        ("70000000-0000-0000-0000-000000000015", "40000000-0000-0000-0000-000000000005", "60000000-0000-0000-0000-000000000003", 100.0, 86.0, 87.5, "ACTIVE"),
        # Neha Verma (avg att = 78.0%, 1 consec abs in BCS502)
        ("70000000-0000-0000-0000-000000000016", "40000000-0000-0000-0000-000000000006", "60000000-0000-0000-0000-000000000001", 50.0, 80.0, 77.78, "ACTIVE"),
        ("70000000-0000-0000-0000-000000000017", "40000000-0000-0000-0000-000000000006", "60000000-0000-0000-0000-000000000002", 66.67, 78.0, 78.57, "ACTIVE"),
        ("70000000-0000-0000-0000-000000000018", "40000000-0000-0000-0000-000000000006", "60000000-0000-0000-0000-000000000003", 100.0, 82.0, 77.78, "ACTIVE"),
    ]
    cur.executemany(
        """
        INSERT INTO enrollments (id, student_id, course_id, completion_pct, internal_score, attendance_pct, status)
        VALUES (?, ?, ?, ?, ?, ?, ?)
        """,
        enrollments,
    )

    # 6. Course Materials
    materials = [
        ("80000000-0000-0000-0000-000000000001", "60000000-0000-0000-0000-000000000001", "Module 3: Agile Sprint Velocity & Burndown Charts", "NOTE", "Comprehensive lecture notes covering Scrum ceremonies, story point estimation, and sprint burndown variance.", "/materials/bcs501-mod3-agile.pdf", "Module 3", "50000000-0000-0000-0000-000000000001", _iso(now - timedelta(days=4))),
        ("80000000-0000-0000-0000-000000000002", "60000000-0000-0000-0000-000000000001", "Case Study: Requirement Traceability Matrix Lab", "ACTIVITY", "Hands-on worksheet mapping IEEE SRS requirements to automated integration test suites.", "/materials/bcs501-rtm-lab.pdf", "Module 3", "50000000-0000-0000-0000-000000000001", _iso(now - timedelta(days=2))),
        ("80000000-0000-0000-0000-000000000003", "60000000-0000-0000-0000-000000000002", "Module 4: TCP Congestion Control (AIMD, Reno & CUBIC)", "SLIDES", "Annotated slides analyzing slow start, congestion avoidance, fast retransmit, and BBR throughput curves.", "/materials/bcs502-tcp-congestion.pdf", "Module 4", "50000000-0000-0000-0000-000000000002", _iso(now - timedelta(days=3))),
        ("80000000-0000-0000-0000-000000000004", "60000000-0000-0000-0000-000000000002", "Wireshark Packet Capture Lab Guide", "ACTIVITY", "Step-by-step packet inspection activity for TCP 3-way handshake and DNS resolution latency.", "/materials/bcs502-wireshark.pdf", "Module 4", "50000000-0000-0000-0000-000000000002", _iso(now - timedelta(days=1))),
        ("80000000-0000-0000-0000-000000000005", "60000000-0000-0000-0000-000000000003", "Module 3: Pumping Lemma for Context-Free Languages", "NOTE", "Worked proofs showing non-context-free languages and parse-tree ambiguity resolution.", "/materials/bcs503-pumping-lemma.pdf", "Module 3", "50000000-0000-0000-0000-000000000003", _iso(now - timedelta(days=5))),
        ("80000000-0000-0000-0000-000000000006", "60000000-0000-0000-0000-000000000003", "Turing Machine Simulator Interactive Walkthrough", "VIDEO", "Recorded session demonstrating multi-tape Turing machine state transitions and decidability.", "/materials/bcs503-tm-video.mp4", "Module 4", "50000000-0000-0000-0000-000000000003", _iso(now - timedelta(days=1))),
    ]
    cur.executemany(
        """
        INSERT INTO course_materials (id, course_id, title, material_type, content_summary, file_url, module_name, posted_by, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        materials,
    )

    # 7. Assignments
    assignments = [
        ("90000000-0000-0000-0000-000000000001", "60000000-0000-0000-0000-000000000001", "SRS Document & Use-Case Modeling", "Draft an IEEE-830 compliant Software Requirements Specification with UML use-case and sequence diagrams.", _iso(now - timedelta(days=5)), 50.0, 1, "50000000-0000-0000-0000-000000000001", _iso(now - timedelta(days=10))),
        ("90000000-0000-0000-0000-000000000002", "60000000-0000-0000-0000-000000000001", "COCOMO-II Effort Estimation Worksheet", "Compute organic and embedded project effort curves and submit sensitivity table.", _iso(now + timedelta(days=3)), 50.0, 1, "50000000-0000-0000-0000-000000000001", _iso(now - timedelta(days=2))),
        ("90000000-0000-0000-0000-000000000003", "60000000-0000-0000-0000-000000000002", "Subnetting & VLSM Addressing Lab", "Design a VLSM IP plan for a 4-building campus topology and verify routing tables.", _iso(now - timedelta(days=6)), 50.0, 1, "50000000-0000-0000-0000-000000000002", _iso(now - timedelta(days=12))),
        ("90000000-0000-0000-0000-000000000004", "60000000-0000-0000-0000-000000000002", "TCP Congestion Control Wireshark Analysis", "Analyze packet loss traces and submit RTT vs cwnd plot before the 48-hour cutoff.", _iso(now + timedelta(hours=18)), 50.0, 1, "50000000-0000-0000-0000-000000000002", _iso(now - timedelta(days=2))),
        ("90000000-0000-0000-0000-000000000005", "60000000-0000-0000-0000-000000000002", "Distance Vector vs Link State Simulation", "Compare Bellman-Ford and Dijkstra convergence under link failure in ns-3.", _iso(now + timedelta(days=6)), 50.0, 1, "50000000-0000-0000-0000-000000000002", _iso(now - timedelta(days=1))),
        ("90000000-0000-0000-0000-000000000006", "60000000-0000-0000-0000-000000000003", "DFA Minimization & Regex Equivalence", "Apply Myhill-Nerode theorem to minimize 6-state automata.", _iso(now - timedelta(days=4)), 50.0, 1, "50000000-0000-0000-0000-000000000003", _iso(now - timedelta(days=9))),
        ("90000000-0000-0000-0000-000000000007", "60000000-0000-0000-0000-000000000003", "CFG to Chomsky Normal Form Conversion", "Convert ambiguous arithmetic grammars into CNF and design a CYK parser trace.", _iso(now + timedelta(hours=32)), 50.0, 1, "50000000-0000-0000-0000-000000000003", _iso(now - timedelta(days=1))),
    ]
    cur.executemany(
        """
        INSERT INTO assignments (id, course_id, title, description, due_date, max_marks, is_published, created_by, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        assignments,
    )

    # 8. Submissions (42 entries: 6 students x 7 assignments)
    submissions = [
        # Aarav Kulkarni
        ("91000000-0000-0000-0000-000000000001", "90000000-0000-0000-0000-000000000001", "40000000-0000-0000-0000-000000000001", "GRADED", 34.0, _iso(now - timedelta(days=6)), "Good use-case coverage; tighten non-functional SLAs.", None),
        ("91000000-0000-0000-0000-000000000002", "90000000-0000-0000-0000-000000000002", "40000000-0000-0000-0000-000000000001", "IN_PROGRESS", None, None, None, None),
        ("91000000-0000-0000-0000-000000000003", "90000000-0000-0000-0000-000000000003", "40000000-0000-0000-0000-000000000001", "GRADED", 22.0, _iso(now - timedelta(days=7)), "Subnet mask errors in VLAN-3; please attend remedial lab.", None),
        ("91000000-0000-0000-0000-000000000004", "90000000-0000-0000-0000-000000000004", "40000000-0000-0000-0000-000000000001", "NOT_STARTED", None, None, None, None),
        ("91000000-0000-0000-0000-000000000005", "90000000-0000-0000-0000-000000000005", "40000000-0000-0000-0000-000000000001", "NOT_STARTED", None, None, None, None),
        ("91000000-0000-0000-0000-000000000006", "90000000-0000-0000-0000-000000000006", "40000000-0000-0000-0000-000000000001", "GRADED", 36.0, _iso(now - timedelta(days=5)), "Clear minimization steps.", None),
        ("91000000-0000-0000-0000-000000000007", "90000000-0000-0000-0000-000000000007", "40000000-0000-0000-0000-000000000001", "IN_PROGRESS", None, None, None, None),

        # Diya Menon
        ("91000000-0000-0000-0000-000000000008", "90000000-0000-0000-0000-000000000001", "40000000-0000-0000-0000-000000000002", "GRADED", 46.0, _iso(now - timedelta(days=6)), "Exemplary SRS architecture.", None),
        ("91000000-0000-0000-0000-000000000009", "90000000-0000-0000-0000-000000000002", "40000000-0000-0000-0000-000000000002", "SUBMITTED", None, _iso(now - timedelta(days=1)), None, "https://submissions.alvas.edu.in/diya-cocomo"),
        ("91000000-0000-0000-0000-000000000010", "90000000-0000-0000-0000-000000000003", "40000000-0000-0000-0000-000000000002", "GRADED", 45.0, _iso(now - timedelta(days=7)), "Accurate VLSM allocation.", None),
        ("91000000-0000-0000-0000-000000000011", "90000000-0000-0000-0000-000000000004", "40000000-0000-0000-0000-000000000002", "IN_PROGRESS", None, None, None, None),
        ("91000000-0000-0000-0000-000000000012", "90000000-0000-0000-0000-000000000005", "40000000-0000-0000-0000-000000000002", "SUBMITTED", None, _iso(now - timedelta(hours=12)), None, "https://submissions.alvas.edu.in/diya-ns3"),
        ("91000000-0000-0000-0000-000000000013", "90000000-0000-0000-0000-000000000006", "40000000-0000-0000-0000-000000000002", "GRADED", 47.0, _iso(now - timedelta(days=5)), "Outstanding state table.", None),
        ("91000000-0000-0000-0000-000000000014", "90000000-0000-0000-0000-000000000007", "40000000-0000-0000-0000-000000000002", "SUBMITTED", None, _iso(now - timedelta(hours=6)), None, "https://submissions.alvas.edu.in/diya-cnf"),

        # Rohan Shetty
        ("91000000-0000-0000-0000-000000000015", "90000000-0000-0000-0000-000000000001", "40000000-0000-0000-0000-000000000003", "GRADED", 28.0, _iso(now - timedelta(days=6)), "Missing sequence diagram edge cases.", None),
        ("91000000-0000-0000-0000-000000000016", "90000000-0000-0000-0000-000000000002", "40000000-0000-0000-0000-000000000003", "NOT_STARTED", None, None, None, None),
        ("91000000-0000-0000-0000-000000000017", "90000000-0000-0000-0000-000000000003", "40000000-0000-0000-0000-000000000003", "GRADED", 19.0, _iso(now - timedelta(days=7)), "Incomplete subnet calculations; attend remedial lab.", None),
        ("91000000-0000-0000-0000-000000000018", "90000000-0000-0000-0000-000000000004", "40000000-0000-0000-0000-000000000003", "NOT_STARTED", None, None, None, None),
        ("91000000-0000-0000-0000-000000000019", "90000000-0000-0000-0000-000000000005", "40000000-0000-0000-0000-000000000003", "NOT_STARTED", None, None, None, None),
        ("91000000-0000-0000-0000-000000000020", "90000000-0000-0000-0000-000000000006", "40000000-0000-0000-0000-000000000003", "GRADED", 29.0, _iso(now - timedelta(days=5)), "Needs revision on Myhill-Nerode equivalence classes.", None),
        ("91000000-0000-0000-0000-000000000021", "90000000-0000-0000-0000-000000000007", "40000000-0000-0000-0000-000000000003", "NOT_STARTED", None, None, None, None),

        # Ananya Sharma
        ("91000000-0000-0000-0000-000000000022", "90000000-0000-0000-0000-000000000001", "40000000-0000-0000-0000-000000000004", "GRADED", 38.0, _iso(now - timedelta(days=6)), "Well-structured SRS requirements.", None),
        ("91000000-0000-0000-0000-000000000023", "90000000-0000-0000-0000-000000000002", "40000000-0000-0000-0000-000000000004", "SUBMITTED", None, _iso(now - timedelta(days=1)), None, "https://submissions.alvas.edu.in/ananya-cocomo"),
        ("91000000-0000-0000-0000-000000000024", "90000000-0000-0000-0000-000000000003", "40000000-0000-0000-0000-000000000004", "GRADED", 33.0, _iso(now - timedelta(days=7)), "Check CIDR block boundaries for Lab-2.", None),
        ("91000000-0000-0000-0000-000000000025", "90000000-0000-0000-0000-000000000004", "40000000-0000-0000-0000-000000000004", "IN_PROGRESS", None, None, None, None),
        ("91000000-0000-0000-0000-000000000026", "90000000-0000-0000-0000-000000000005", "40000000-0000-0000-0000-000000000004", "NOT_STARTED", None, None, None, None),
        ("91000000-0000-0000-0000-000000000027", "90000000-0000-0000-0000-000000000006", "40000000-0000-0000-0000-000000000004", "GRADED", 39.0, _iso(now - timedelta(days=5)), "Good transition table minimization.", None),
        ("91000000-0000-0000-0000-000000000028", "90000000-0000-0000-0000-000000000007", "40000000-0000-0000-0000-000000000004", "IN_PROGRESS", None, None, None, None),

        # Karthik Kamath
        ("91000000-0000-0000-0000-000000000029", "90000000-0000-0000-0000-000000000001", "40000000-0000-0000-0000-000000000005", "GRADED", 44.0, _iso(now - timedelta(days=6)), "Strong traceability matrix.", None),
        ("91000000-0000-0000-0000-000000000030", "90000000-0000-0000-0000-000000000002", "40000000-0000-0000-0000-000000000005", "SUBMITTED", None, _iso(now - timedelta(days=1)), None, "https://submissions.alvas.edu.in/karthik-cocomo"),
        ("91000000-0000-0000-0000-000000000031", "90000000-0000-0000-0000-000000000003", "40000000-0000-0000-0000-000000000005", "GRADED", 42.0, _iso(now - timedelta(days=7)), "Clean subnet allocation.", None),
        ("91000000-0000-0000-0000-000000000032", "90000000-0000-0000-0000-000000000004", "40000000-0000-0000-0000-000000000005", "SUBMITTED", None, _iso(now - timedelta(hours=8)), None, "https://submissions.alvas.edu.in/karthik-wireshark"),
        ("91000000-0000-0000-0000-000000000033", "90000000-0000-0000-0000-000000000005", "40000000-0000-0000-0000-000000000005", "IN_PROGRESS", None, None, None, None),
        ("91000000-0000-0000-0000-000000000034", "90000000-0000-0000-0000-000000000006", "40000000-0000-0000-0000-000000000005", "GRADED", 43.0, _iso(now - timedelta(days=5)), "Solid DFA proof.", None),
        ("91000000-0000-0000-0000-000000000035", "90000000-0000-0000-0000-000000000007", "40000000-0000-0000-0000-000000000005", "SUBMITTED", None, _iso(now - timedelta(hours=4)), None, "https://submissions.alvas.edu.in/karthik-cnf"),

        # Neha Verma
        ("91000000-0000-0000-0000-000000000036", "90000000-0000-0000-0000-000000000001", "40000000-0000-0000-0000-000000000006", "GRADED", 40.0, _iso(now - timedelta(days=6)), "Thorough use-case specifications.", None),
        ("91000000-0000-0000-0000-000000000037", "90000000-0000-0000-0000-000000000002", "40000000-0000-0000-0000-000000000006", "IN_PROGRESS", None, None, None, None),
        ("91000000-0000-0000-0000-000000000038", "90000000-0000-0000-0000-000000000003", "40000000-0000-0000-0000-000000000006", "GRADED", 39.0, _iso(now - timedelta(days=7)), "Good VLSM partitioning.", None),
        ("91000000-0000-0000-0000-000000000039", "90000000-0000-0000-0000-000000000004", "40000000-0000-0000-0000-000000000006", "NOT_STARTED", None, None, None, None),
        ("91000000-0000-0000-0000-000000000040", "90000000-0000-0000-0000-000000000005", "40000000-0000-0000-0000-000000000006", "SUBMITTED", None, _iso(now - timedelta(hours=10)), None, "https://submissions.alvas.edu.in/neha-ns3"),
        ("91000000-0000-0000-0000-000000000041", "90000000-0000-0000-0000-000000000006", "40000000-0000-0000-0000-000000000006", "GRADED", 41.0, _iso(now - timedelta(days=5)), "Very clear regex reduction.", None),
        ("91000000-0000-0000-0000-000000000042", "90000000-0000-0000-0000-000000000007", "40000000-0000-0000-0000-000000000006", "SUBMITTED", None, _iso(now - timedelta(hours=5)), None, "https://submissions.alvas.edu.in/neha-cnf"),
    ]
    cur.executemany(
        """
        INSERT INTO submissions (id, assignment_id, student_id, status, score, submitted_at, feedback, submission_url)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        """,
        submissions,
    )

    # 9. Attendance (Consistent course percentages & exact consecutive absences for all 6 students)
    c1, c2, c3 = "60000000-0000-0000-0000-000000000001", "60000000-0000-0000-0000-000000000002", "60000000-0000-0000-0000-000000000003"
    f1, f2, f3 = "50000000-0000-0000-0000-000000000001", "50000000-0000-0000-0000-000000000002", "50000000-0000-0000-0000-000000000003"
    attendance_rows = [
        # 1. Aarav Kulkarni (72.5% avg, 3 consecutive absences in BCS502)
        *_build_course_attendance("40000000-0000-0000-0000-000000000001", c1, 1, f1, 8, {-4}),
        *_build_course_attendance(
            "40000000-0000-0000-0000-000000000001", c2, 2, f2, 10, {-3, -2, -1},
            {-3: "Uninformed absence", -2: "Missed lab tutorial", -1: "3rd consecutive absence"},
        ),
        *_build_course_attendance("40000000-0000-0000-0000-000000000001", c3, 3, f3, 10, {-9, -7, -5, -3}),

        # 2. Diya Menon (91.2% avg, 0 consecutive absences)
        *_build_course_attendance("40000000-0000-0000-0000-000000000002", c1, 1, f1, 11, {-6}),
        *_build_course_attendance("40000000-0000-0000-0000-000000000002", c2, 2, f2, 12, {-7}),
        *_build_course_attendance("40000000-0000-0000-0000-000000000002", c3, 3, f3, 11, {-5}),

        # 3. Rohan Shetty (66.0% avg, 4 consecutive absences in BCS502)
        *_build_course_attendance("40000000-0000-0000-0000-000000000003", c1, 1, f1, 7, {-5, -3}),
        *_build_course_attendance(
            "40000000-0000-0000-0000-000000000003", c2, 2, f2, 10, {-4, -3, -2, -1},
            {-4: "Uninformed absence", -3: "Missed CN lecture", -2: "Missed socket lab", -1: "4th consecutive absence"},
        ),
        *_build_course_attendance("40000000-0000-0000-0000-000000000003", c3, 3, f3, 9, {-7, -5, -3}),

        # 4. Ananya Sharma (74.0% avg, 2 consecutive absences in BCS502)
        *_build_course_attendance("40000000-0000-0000-0000-000000000004", c1, 1, f1, 9, {-6, -3}),
        *_build_course_attendance(
            "40000000-0000-0000-0000-000000000004", c2, 2, f2, 11, {-6, -2, -1},
            {-2: "Medical leave notice pending", -1: "2nd consecutive absence"},
        ),
        *_build_course_attendance("40000000-0000-0000-0000-000000000004", c3, 3, f3, 7, {-5, -3}),

        # 5. Karthik Kamath (86.5% avg, 0 consecutive absences)
        *_build_course_attendance("40000000-0000-0000-0000-000000000005", c1, 1, f1, 8, {-5}),
        *_build_course_attendance("40000000-0000-0000-0000-000000000005", c2, 2, f2, 13, {-9, -4}),
        *_build_course_attendance("40000000-0000-0000-0000-000000000005", c3, 3, f3, 8, {-4}),

        # 6. Neha Verma (78.0% avg, 1 consecutive absence in BCS502)
        *_build_course_attendance("40000000-0000-0000-0000-000000000006", c1, 1, f1, 9, {-6, -3}),
        *_build_course_attendance(
            "40000000-0000-0000-0000-000000000006", c2, 2, f2, 14, {-10, -5, -1},
            {-1: "1st absence — family travel"},
        ),
        *_build_course_attendance("40000000-0000-0000-0000-000000000006", c3, 3, f3, 9, {-7, -4}),
    ]
    for idx, row in enumerate(attendance_rows, start=1):
        cur.execute(
            """
            INSERT INTO attendance (id, student_id, course_id, date, period_number, status, marked_by, remarks)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (f"92000000-0000-0000-0000-{idx:012d}", *row),
        )

    # 10. Timetable (Mon-Fri, rich Friday schedule)
    timetable_rows = [
        ("60000000-0000-0000-0000-000000000001", "50000000-0000-0000-0000-000000000001", "MONDAY", 1, "09:00", "09:55", "LH-301", 5, "A"),
        ("60000000-0000-0000-0000-000000000002", "50000000-0000-0000-0000-000000000002", "MONDAY", 2, "10:00", "10:55", "LH-301", 5, "A"),
        ("60000000-0000-0000-0000-000000000003", "50000000-0000-0000-0000-000000000003", "MONDAY", 3, "11:15", "12:10", "LH-302", 5, "A"),

        ("60000000-0000-0000-0000-000000000002", "50000000-0000-0000-0000-000000000002", "TUESDAY", 1, "09:00", "09:55", "LH-301", 5, "A"),
        ("60000000-0000-0000-0000-000000000003", "50000000-0000-0000-0000-000000000003", "TUESDAY", 2, "10:00", "10:55", "LH-302", 5, "A"),
        ("60000000-0000-0000-0000-000000000001", "50000000-0000-0000-0000-000000000001", "TUESDAY", 4, "14:00", "14:55", "SE-LAB-2", 5, "A"),

        ("60000000-0000-0000-0000-000000000003", "50000000-0000-0000-0000-000000000003", "WEDNESDAY", 1, "09:00", "09:55", "LH-302", 5, "A"),
        ("60000000-0000-0000-0000-000000000001", "50000000-0000-0000-0000-000000000001", "WEDNESDAY", 2, "10:00", "10:55", "LH-301", 5, "A"),
        ("60000000-0000-0000-0000-000000000002", "50000000-0000-0000-0000-000000000002", "WEDNESDAY", 3, "11:15", "12:10", "CN-LAB-1", 5, "A"),

        ("60000000-0000-0000-0000-000000000001", "50000000-0000-0000-0000-000000000001", "THURSDAY", 2, "10:00", "10:55", "LH-301", 5, "A"),
        ("60000000-0000-0000-0000-000000000002", "50000000-0000-0000-0000-000000000002", "THURSDAY", 3, "11:15", "12:10", "LH-301", 5, "A"),
        ("60000000-0000-0000-0000-000000000003", "50000000-0000-0000-0000-000000000003", "THURSDAY", 4, "14:00", "14:55", "LH-302", 5, "A"),

        ("60000000-0000-0000-0000-000000000001", "50000000-0000-0000-0000-000000000001", "FRIDAY", 1, "09:00", "09:55", "LH-301", 5, "A"),
        ("60000000-0000-0000-0000-000000000002", "50000000-0000-0000-0000-000000000002", "FRIDAY", 2, "10:00", "10:55", "CN-LAB-1", 5, "A"),
        ("60000000-0000-0000-0000-000000000003", "50000000-0000-0000-0000-000000000003", "FRIDAY", 3, "11:15", "12:10", "LH-302", 5, "A"),
        ("60000000-0000-0000-0000-000000000002", "50000000-0000-0000-0000-000000000002", "FRIDAY", 5, "15:30", "16:25", "LH-301", 5, "A"),
    ]
    for idx, row in enumerate(timetable_rows, start=1):
        cur.execute(
            """
            INSERT INTO timetable (id, course_id, faculty_id, substitute_faculty_id, day_of_week, period_number, start_time, end_time, room, semester, section, is_substituted, substitution_date)
            VALUES (?, ?, ?, NULL, ?, ?, ?, ?, ?, ?, ?, 0, NULL)
            """,
            (f"93000000-0000-0000-0000-{idx:012d}", *row),
        )

    # 11. Calendar Events
    events = [
        ("94000000-0000-0000-0000-000000000001", "TCP Congestion Control Wireshark Analysis Due", "Mandatory lab trace submission for BCS502.", "ASSIGNMENT_DEADLINE", "60000000-0000-0000-0000-000000000002", _iso(now + timedelta(hours=18)), _iso(now + timedelta(hours=18, minutes=30)), "Campus LMS Portal", 0, "20000000-0000-0000-0000-000000000002"),
        ("94000000-0000-0000-0000-000000000002", "CFG to Chomsky Normal Form Due", "Submit CNF grammar reduction steps.", "ASSIGNMENT_DEADLINE", "60000000-0000-0000-0000-000000000003", _iso(now + timedelta(hours=32)), _iso(now + timedelta(hours=32, minutes=30)), "Campus LMS Portal", 0, "20000000-0000-0000-0000-000000000003"),
        ("94000000-0000-0000-0000-000000000003", "Live Remedial Clinic: TCP Congestion & Subnetting", "Interactive live Q&A and packet trace walkthrough by Dr. Vikramaditya Nair.", "LIVE_CLASS", "60000000-0000-0000-0000-000000000002", _iso(now + timedelta(minutes=35)), _iso(now + timedelta(hours=1, minutes=35)), "Virtual Room A + CN-LAB-1", 1, "20000000-0000-0000-0000-000000000002"),
        ("94000000-0000-0000-0000-000000000004", "Agile Architecture Guest Seminar", "Industry sprint review session for BCS501.", "COURSE_SESSION", "60000000-0000-0000-0000-000000000001", _iso(now + timedelta(days=2)), _iso(now + timedelta(days=2, hours=1)), "Auditorium Block B", 0, "20000000-0000-0000-0000-000000000001"),
        ("94000000-0000-0000-0000-000000000005", "Internal Assessment II (CIE-2)", "Mid-semester written assessment covering Modules 3 & 4.", "EXAM", "60000000-0000-0000-0000-000000000003", _iso(now + timedelta(days=7)), _iso(now + timedelta(days=7, hours=2)), "Exam Hall C-204", 0, "10000000-0000-0000-0000-000000000001"),
        ("94000000-0000-0000-0000-000000000006", "Alvas TechFest & AI Innovation Hackathon", "Annual campus-wide engineering showcase and agentic AI demo day.", "COLLEGE_EVENT", None, _iso(now + timedelta(days=5)), _iso(now + timedelta(days=5, hours=6)), "Main Campus Convention Center", 0, "10000000-0000-0000-0000-000000000001"),
    ]
    cur.executemany(
        """
        INSERT INTO events (id, title, description, event_type, course_id, start_time, end_time, location, is_live, created_by)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        events,
    )

    # 12. Student Behavior Logs
    behaviors = [
        ("95000000-0000-0000-0000-000000000001", "40000000-0000-0000-0000-000000000001", "60000000-0000-0000-0000-000000000002", "50000000-0000-0000-0000-000000000002", "CONCERN", "Attendance & Lab Focus", "Missed 3 consecutive Computer Networks sessions and scored 22/50 in VLSM lab. Needs parent-faculty mentorship sync.", _iso(now - timedelta(hours=3))),
        ("95000000-0000-0000-0000-000000000002", "40000000-0000-0000-0000-000000000001", "60000000-0000-0000-0000-000000000001", "50000000-0000-0000-0000-000000000001", "NEUTRAL", "Project Collaboration", "Participated in Scrum standup, needs reminder on upcoming COCOMO estimation deadline.", _iso(now - timedelta(days=2))),
        ("95000000-0000-0000-0000-000000000003", "40000000-0000-0000-0000-000000000002", "60000000-0000-0000-0000-000000000003", "50000000-0000-0000-0000-000000000003", "POSITIVE", "Peer Leadership", "Assisted peers in DFA minimization workshop and submitted CNF derivation early.", _iso(now - timedelta(days=1))),
        ("95000000-0000-0000-0000-000000000004", "40000000-0000-0000-0000-000000000003", "60000000-0000-0000-0000-000000000002", "50000000-0000-0000-0000-000000000002", "CONCERN", "Attendance & Academic Risk", "4 consecutive absences in BCS502 and 19/50 in VLSM lab. Immediate counseling recommended.", _iso(now - timedelta(hours=4))),
        ("95000000-0000-0000-0000-000000000005", "40000000-0000-0000-0000-000000000004", "60000000-0000-0000-0000-000000000002", "50000000-0000-0000-0000-000000000002", "NEUTRAL", "Attendance Watch", "Attendance dipped to 74.0% after 2 consecutive absences; catching up on lab submissions.", _iso(now - timedelta(days=1))),
        ("95000000-0000-0000-0000-000000000006", "40000000-0000-0000-0000-000000000005", "60000000-0000-0000-0000-000000000001", "50000000-0000-0000-0000-000000000001", "POSITIVE", "Consistent Engagement", "High sprint deliverable quality and regular lab attendance.", _iso(now - timedelta(days=2))),
        ("95000000-0000-0000-0000-000000000007", "40000000-0000-0000-0000-000000000006", "60000000-0000-0000-0000-000000000003", "50000000-0000-0000-0000-000000000003", "POSITIVE", "Class Participation", "Submitted CNF assignment ahead of schedule with neat derivations.", _iso(now - timedelta(days=1))),
    ]
    cur.executemany(
        """
        INSERT INTO student_behavior_logs (id, student_id, course_id, logged_by, sentiment, category, note, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        """,
        behaviors,
    )

    # 13. Agent Approvals & Parent Communications
    aarav_msg_en = (
        "Dear Mr. Suresh Kulkarni, we are reaching out from Alvas Institute CSE Dept regarding Aarav Kulkarni (4AL23CS001). "
        "His Computer Networks (BCS502) attendance has dropped to 70% with 3 consecutive absences, and an urgent lab deadline is due within 18 hours. "
        "We have scheduled a live remedial clinic today and kindly invite you to connect with Dr. Vikramaditya Nair to support Aarav."
    )
    aarav_msg_kn = (
        "ಆತ್ಮೀಯ ಶ್ರೀ ಸುರೇಶ್ ಕುಲಕರ್ಣಿ ಅವರಿಗೆ, ಆಳ್ವಾಸ್ ಇನ್‌ಸ್ಟಿಟ್ಯೂಟ್ CSE ವಿಭಾಗದಿಂದ ಆರವ್ ಕುಲಕರ್ಣಿ (4AL23CS001) ಕುರಿತು ಸಂದೇಶ. "
        "ಅವರ ಕಂಪ್ಯೂಟರ್ ನೆಟ್‌ವರ್ಕ್ಸ್ (BCS502) ಹಾಜರಾತಿ 70% ಕ್ಕೆ ಇಳಿದಿದ್ದು ಸತತ 3 ತರಗತಿಗಳಿಗೆ ಗೈರುಹಾಜರಾಗಿದ್ದಾರೆ ಹಾಗೂ 18 ಗಂಟೆಗಳಲ್ಲಿ ಪ್ರಯೋಗಾಲಯದ ಅಸೈನ್‌ಮೆಂಟ್ ಸಲ್ಲಿಸಬೇಕಿದೆ. "
        "ಇಂದು ವಿಶೇಷ ಪರಿಹಾರ ತರಗತಿ ಏರ್ಪಡಿಸಲಾಗಿದೆ; ದಯವಿಟ್ಟು ಡಾ. ವಿಕ್ರಮಾದಿತ್ಯ ನಾಯರ್ ಅವರೊಂದಿಗೆ ಸಂಪರ್ಕಿಸಲು ಕೋರುತ್ತೇವೆ."
    )
    diya_msg_en = (
        "Dear Mrs. Meera Menon, here is Diya Menon's monthly academic digest: 91.2% attendance across all core CSE subjects, "
        "92% internal assessment average, and commendable peer leadership in Theory of Computation workshops."
    )
    rohan_msg_en = (
        "Dear Mr. Prakash Shetty, urgent academic alert for Rohan Shetty (4AL23CS028): overall attendance has dropped to 66.0% "
        "with 4 consecutive absences in Computer Networks (BCS502) and 38% lab score. Please connect with Dr. Vikramaditya Nair for immediate support."
    )
    rohan_msg_kn = (
        "ಆತ್ಮೀಯ ಶ್ರೀ ಪ್ರಕಾಶ್ ಶೆಟ್ಟಿ ಅವರಿಗೆ, ರೋಹನ್ ಶೆಟ್ಟಿ (4AL23CS028) ಕುರಿತು ತುರ್ತು ಶೈಕ್ಷಣಿಕ ಸೂಚನೆ. "
        "ಅವರ ಒಟ್ಟಾರೆ ಹಾಜರಾತಿ 66.0% ಕ್ಕೆ ಇಳಿದಿದ್ದು, ಕಂಪ್ಯೂಟರ್ ನೆಟ್‌ವರ್ಕ್ಸ್ (BCS502) ತರಗತಿಗಳಿಗೆ ಸತತ 4 ಗೈರುಹಾಜರಿಗಳಿವೆ. "
        "ತಕ್ಷಣದ ಮಾರ್ಗದರ್ಶನಕ್ಕಾಗಿ ದಯವಿಟ್ಟು ಡಾ. ವಿಕ್ರಮಾದಿತ್ಯ ನಾಯರ್ ಅವರನ್ನು ಸಂಪರ್ಕಿಸಿ."
    )

    approvals = [
        (
            "a0000000-0000-0000-0000-000000000001",
            "INTERVENTION_AGENT",
            "INTERVENTION_ALERT",
            "Early Intervention Alert: Aarav Kulkarni (BCS502 Attendance 70% & 3 Consecutive Absences)",
            "ADMIN",
            "10000000-0000-0000-0000-000000000001",
            "40000000-0000-0000-0000-000000000001",
            "50000000-0000-0000-0000-000000000002",
            "60000000-0000-0000-0000-000000000002",
            json.dumps([
                "Detected BCS502 Computer Networks attendance at 70.0% (below 75% institutional threshold).",
                "Detected 3 consecutive ABSENT entries over the last 3 scheduled classes.",
                "Observed low score (22/50 = 44%) on Subnetting & VLSM Addressing Lab.",
                "Flagged recent CONCERN behavioral remark by Dr. Vikramaditya Nair.",
                "Selected Kannada (kn) bilingual outreach based on student parent preference.",
            ]),
            0.95,
            json.dumps({"attendance_pct": 70.0, "consecutive_absences": 3, "internal_score": 44.0, "risk_level": "HIGH", "course_code": "BCS502"}),
            aarav_msg_en,
            aarav_msg_kn,
            "kn",
            "PENDING_APPROVAL",
            None,
            None,
            None,
            json.dumps([{"timestamp": _iso(now - timedelta(hours=2)), "event": "STAGED_BY_INTERVENTION_AGENT"}]),
            _iso(now - timedelta(hours=2)),
        ),
        (
            "a0000000-0000-0000-0000-000000000002",
            "INTERVENTION_AGENT",
            "MONTHLY_DIGEST",
            "Monthly Holistic Progress Digest: Diya Menon (CSE 5A)",
            "ADMIN",
            "10000000-0000-0000-0000-000000000001",
            "40000000-0000-0000-0000-000000000002",
            None,
            None,
            json.dumps([
                "Aggregated 30-day attendance across BCS501, BCS502, BCS503: 91.2% average.",
                "Verified 100% on-time submission completion for Module 3 milestones.",
                "Included POSITIVE peer leadership remark from Prof. Sneha Deshmukh.",
            ]),
            0.97,
            json.dumps({"attendance_avg": 91.2, "gpa": 9.12, "risk_level": "LOW"}),
            diya_msg_en,
            diya_msg_en,
            "en",
            "APPROVED",
            "10000000-0000-0000-0000-000000000001",
            _iso(now - timedelta(days=2)),
            "Verified monthly progress metrics and dispatched to parent.",
            json.dumps([
                {"timestamp": _iso(now - timedelta(days=2, hours=2)), "event": "STAGED_BY_INTERVENTION_AGENT"},
                {"timestamp": _iso(now - timedelta(days=2)), "event": "APPROVED_AND_SENT_BY_ADMIN"},
            ]),
            _iso(now - timedelta(days=2, hours=2)),
        ),
        (
            "a0000000-0000-0000-0000-000000000003",
            "INTERVENTION_AGENT",
            "INTERVENTION_ALERT",
            "Critical Risk Alert: Rohan Shetty (66.0% Attendance & 4 Consecutive Absences)",
            "ADMIN",
            "10000000-0000-0000-0000-000000000001",
            "40000000-0000-0000-0000-000000000003",
            "50000000-0000-0000-0000-000000000002",
            "60000000-0000-0000-0000-000000000002",
            json.dumps([
                "Detected overall attendance at 66.0% and BCS502 attendance at 60.0% (< 75% threshold).",
                "Detected 4 consecutive ABSENT entries in Computer Networks (BCS502).",
                "Observed low VLSM lab score (19/50 = 38%) and CGPA 6.68.",
                "Selected Kannada (kn) bilingual outreach based on student parent preference.",
            ]),
            0.97,
            json.dumps({"attendance_pct": 60.0, "consecutive_absences": 4, "internal_score": 38.0, "risk_level": "CRITICAL", "course_code": "BCS502"}),
            rohan_msg_en,
            rohan_msg_kn,
            "kn",
            "PENDING_APPROVAL",
            None,
            None,
            None,
            json.dumps([{"timestamp": _iso(now - timedelta(hours=3)), "event": "STAGED_BY_INTERVENTION_AGENT"}]),
            _iso(now - timedelta(hours=3)),
        ),
    ]
    cur.executemany(
        """
        INSERT INTO agent_approvals (
            id, agent_type, category, title, target_role, assigned_to_user_id,
            student_id, faculty_id, course_id, reasoning_trace, confidence_score,
            payload, draft_message_en, draft_message_local, target_language,
            status, reviewed_by, reviewed_at, review_note, audit_log, created_at
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        approvals,
    )

    parent_comms = [
        ("b0000000-0000-0000-0000-000000000001", "40000000-0000-0000-0000-000000000001", "a0000000-0000-0000-0000-000000000001", "INTERVENTION_ALERT", "WHATSAPP", "kn", aarav_msg_en, aarav_msg_kn, "+91-94480-77101", "suresh.kulkarni@example.com", "demo-ack-token-aarav", "STAGED", None, None, None, 0, _iso(now - timedelta(hours=2))),
        ("b0000000-0000-0000-0000-000000000002", "40000000-0000-0000-0000-000000000002", "a0000000-0000-0000-0000-000000000002", "MONTHLY_DIGEST", "WHATSAPP", "en", diya_msg_en, diya_msg_en, "+91-94480-77102", "meera.menon@example.com", "demo-ack-token-diya", "ACKNOWLEDGED", _iso(now - timedelta(days=2)), _iso(now - timedelta(days=1, hours=18)), "Thank you for the update! Very happy to see Diya mentoring classmates.", 0, _iso(now - timedelta(days=2))),
        ("b0000000-0000-0000-0000-000000000003", "40000000-0000-0000-0000-000000000003", "a0000000-0000-0000-0000-000000000003", "INTERVENTION_ALERT", "WHATSAPP", "kn", rohan_msg_en, rohan_msg_kn, "+91-94480-77103", "prakash.shetty@example.com", "demo-ack-token-rohan", "STAGED", None, None, None, 0, _iso(now - timedelta(hours=3))),
    ]
    cur.executemany(
        """
        INSERT INTO parent_communications (
            id, student_id, approval_id, communication_type, channel, language,
            message_en, message_local, recipient_phone, recipient_email,
            ack_token, status, sent_at, acknowledged_at, parent_feedback_note, callback_requested, created_at
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """,
        parent_comms,
    )

    # 14. Notifications & Audit Logs
    notifications = [
        ("c0000000-0000-0000-0000-000000000001", "30000000-0000-0000-0000-000000000001", "Urgent: Wireshark Lab due in 18 hours", "TCP Congestion Control Wireshark Analysis (BCS502) is less than 48h from deadline.", "DEADLINE", "/student?usn=4AL23CS001", 0, _iso(now - timedelta(hours=1))),
        ("c0000000-0000-0000-0000-000000000002", "30000000-0000-0000-0000-000000000001", "Live Remedial Clinic Today", "Dr. Vikramaditya Nair scheduled a Computer Networks remedial session starting soon.", "LIVE_CLASS", "/student?usn=4AL23CS001", 0, _iso(now - timedelta(minutes=30))),
        ("c0000000-0000-0000-0000-000000000003", "30000000-0000-0000-0000-000000000002", "Grade Posted: DFA Minimization", "Prof. Sneha Deshmukh graded your submission: 47/50.", "GRADE", "/student?usn=4AL23CS014", 0, _iso(now - timedelta(days=1))),
        ("c0000000-0000-0000-0000-000000000004", "30000000-0000-0000-0000-000000000003", "Attendance Alert: 4 Consecutive Absences", "Your Computer Networks (BCS502) attendance is 60.0%. Please attend today's remedial clinic.", "ATTENDANCE", "/student?usn=4AL23CS028", 0, _iso(now - timedelta(hours=2))),
        ("c0000000-0000-0000-0000-000000000005", "30000000-0000-0000-0000-000000000004", "Attendance Watch: 74.0% Overall", "You are 1% shy of the 75% institutional threshold. Complete your BCS502 Wireshark lab.", "DEADLINE", "/student?usn=4AL23CS035", 0, _iso(now - timedelta(hours=3))),
        ("c0000000-0000-0000-0000-000000000006", "30000000-0000-0000-0000-000000000005", "Great Progress in BCS501 & BCS503", "All Module 3 milestones completed with 86.5% attendance.", "GRADE", "/student?usn=4AL23CS042", 0, _iso(now - timedelta(days=1))),
        ("c0000000-0000-0000-0000-000000000007", "30000000-0000-0000-0000-000000000006", "Upcoming Deadline: Wireshark Lab", "TCP Congestion Control Wireshark Analysis is due in 18 hours.", "DEADLINE", "/student?usn=4AL23CS055", 0, _iso(now - timedelta(hours=4))),
    ]
    cur.executemany(
        """
        INSERT INTO notifications (id, user_id, title, message, category, link_url, is_read, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        """,
        notifications,
    )

    cur.execute(
        """
        INSERT INTO audit_logs (id, actor_user_id, actor_role, action, entity_type, entity_id, details, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (
            "d0000000-0000-0000-0000-000000000001",
            "10000000-0000-0000-0000-000000000001",
            "ADMIN",
            "APPROVE_AND_SEND_COMMUNICATION",
            "agent_approvals",
            "a0000000-0000-0000-0000-000000000002",
            json.dumps({"student_usn": "4AL23CS014", "channel": "WHATSAPP", "category": "MONTHLY_DIGEST"}),
            _iso(now - timedelta(days=2)),
        ),
    )

    conn.commit()
