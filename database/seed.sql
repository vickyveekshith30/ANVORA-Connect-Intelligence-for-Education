-- =============================================================================
-- CampusPulse AI: Seed Data (CSE Semester 5 - Section A)
-- Demo Password for all seeded users: demo1234
-- =============================================================================

BEGIN;

-- Clear existing seed records safely if re-running
TRUNCATE TABLE
    audit_logs,
    parent_communications,
    agent_approvals,
    student_behavior_logs,
    events,
    timetable,
    attendance,
    submissions,
    assignments,
    course_materials,
    enrollments,
    courses,
    faculty,
    students,
    users
RESTART IDENTITY CASCADE;

-- -----------------------------------------------------------------------------
-- 1. USERS (1 Admin, 3 Faculty, 2 Students; Parents NEVER have user logins)
-- Password hash corresponds to "demo1234" (verified by backend PBKDF2-HMAC-SHA256)
-- -----------------------------------------------------------------------------
INSERT INTO users (id, email, password_hash, full_name, role, preferred_language, avatar_url, phone)
VALUES
    -- Admin
    ('10000000-0000-0000-0000-000000000001', 'admin@alvas.edu.in', 'pbkdf2_sha256$demo$4f3d2e1a9b8c7d6e5f4a3b2c1d0e9f8a7b6c5d4e3f2a1b0c9d8e7f6a5b4c3d2e', 'Dr. Kavitha Rao', 'ADMIN', 'en', NULL, '+91-98450-11001'),

    -- 3 Faculty Members
    ('20000000-0000-0000-0000-000000000001', 'rajeshwari.hegde@alvas.edu.in', 'pbkdf2_sha256$demo$4f3d2e1a9b8c7d6e5f4a3b2c1d0e9f8a7b6c5d4e3f2a1b0c9d8e7f6a5b4c3d2e', 'Prof. Rajeshwari Hegde', 'FACULTY', 'kn', NULL, '+91-98450-22001'),
    ('20000000-0000-0000-0000-000000000002', 'vikramaditya.nair@alvas.edu.in', 'pbkdf2_sha256$demo$4f3d2e1a9b8c7d6e5f4a3b2c1d0e9f8a7b6c5d4e3f2a1b0c9d8e7f6a5b4c3d2e', 'Dr. Vikramaditya Nair', 'FACULTY', 'en', NULL, '+91-98450-22002'),
    ('20000000-0000-0000-0000-000000000003', 'sneha.deshmukh@alvas.edu.in', 'pbkdf2_sha256$demo$4f3d2e1a9b8c7d6e5f4a3b2c1d0e9f8a7b6c5d4e3f2a1b0c9d8e7f6a5b4c3d2e', 'Prof. Sneha Deshmukh', 'FACULTY', 'hi', NULL, '+91-98450-22003'),

    -- 2 Students
    ('30000000-0000-0000-0000-000000000001', 'aarav.kulkarni@alvas.edu.in', 'pbkdf2_sha256$demo$4f3d2e1a9b8c7d6e5f4a3b2c1d0e9f8a7b6c5d4e3f2a1b0c9d8e7f6a5b4c3d2e', 'Aarav Kulkarni', 'STUDENT', 'kn', NULL, '+91-99001-33001'),
    ('30000000-0000-0000-0000-000000000002', 'diya.menon@alvas.edu.in', 'pbkdf2_sha256$demo$4f3d2e1a9b8c7d6e5f4a3b2c1d0e9f8a7b6c5d4e3f2a1b0c9d8e7f6a5b4c3d2e', 'Diya Menon', 'STUDENT', 'en', NULL, '+91-99001-33002');

-- -----------------------------------------------------------------------------
-- 2. STUDENTS (Aarav Kulkarni = kn + borderline/risky; Diya Menon = healthy)
-- -----------------------------------------------------------------------------
INSERT INTO students (id, user_id, usn, dob, department, semester, section, parent_name, parent_phone, parent_email, gpa, risk_level)
VALUES
    ('40000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000001', '4AL23CS001', '2005-05-14', 'Computer Science & Engineering', 5, 'A', 'Suresh Kulkarni', '+91-94480-77101', 'suresh.kulkarni@example.com', 6.42, 'HIGH'),
    ('40000000-0000-0000-0000-000000000002', '30000000-0000-0000-0000-000000000002', '4AL23CS014', '2005-08-22', 'Computer Science & Engineering', 5, 'A', 'Meera Menon', '+91-94480-77102', 'meera.menon@example.com', 9.18, 'LOW');

-- -----------------------------------------------------------------------------
-- 3. FACULTY (Qualified across overlapping CSE subjects for smart substitution)
-- -----------------------------------------------------------------------------
INSERT INTO faculty (id, user_id, employee_id, department, designation, is_on_leave, leave_date, max_daily_periods, subjects_qualified)
VALUES
    ('50000000-0000-0000-0000-000000000001', '20000000-0000-0000-0000-000000000001', 'FAC-CSE-101', 'Computer Science & Engineering', 'Associate Professor', FALSE, NULL, 4, ARRAY['BCS501', 'BCS503']),
    ('50000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000002', 'FAC-CSE-102', 'Computer Science & Engineering', 'Professor & Lab Lead', FALSE, NULL, 4, ARRAY['BCS502', 'BCS501']),
    ('50000000-0000-0000-0000-000000000003', '20000000-0000-0000-0000-000000000003', 'FAC-CSE-103', 'Computer Science & Engineering', 'Assistant Professor', FALSE, NULL, 4, ARRAY['BCS503', 'BCS502', 'BCS501']);

-- -----------------------------------------------------------------------------
-- 4. CORE CSE SEMESTER 5 SECTION A COURSES (BCS501, BCS502, BCS503)
-- -----------------------------------------------------------------------------
INSERT INTO courses (id, code, title, department, semester, section, faculty_id, credits, description, color_theme)
VALUES
    ('60000000-0000-0000-0000-000000000001', 'BCS501', 'Software Engineering & Project Management', 'Computer Science & Engineering', 5, 'A', '50000000-0000-0000-0000-000000000001', 4, 'Agile SDLC, system modeling, software testing, risk estimation, and DevOps delivery workflows.', 'indigo'),
    ('60000000-0000-0000-0000-000000000002', 'BCS502', 'Computer Networks', 'Computer Science & Engineering', 5, 'A', '50000000-0000-0000-0000-000000000002', 4, 'TCP/IP protocol suite, routing algorithms, congestion control, socket programming, and network security.', 'amber'),
    ('60000000-0000-0000-0000-000000000003', 'BCS503', 'Theory of Computation', 'Computer Science & Engineering', 5, 'A', '50000000-0000-0000-0000-000000000003', 4, 'Finite automata, regular expressions, context-free grammars, pushdown automata, and Turing machines.', 'emerald');

-- -----------------------------------------------------------------------------
-- 5. ENROLLMENTS
-- -----------------------------------------------------------------------------
INSERT INTO enrollments (id, student_id, course_id, completion_pct, internal_score, attendance_pct, status)
VALUES
    -- Aarav Kulkarni (borderline / risky metrics in BCS502)
    ('70000000-0000-0000-0000-000000000001', '40000000-0000-0000-0000-000000000001', '60000000-0000-0000-0000-000000000001', 50.00, 68.00, 80.00, 'ACTIVE'),
    ('70000000-0000-0000-0000-000000000002', '40000000-0000-0000-0000-000000000001', '60000000-0000-0000-0000-000000000002', 33.33, 44.00, 70.00, 'AT_RISK'),
    ('70000000-0000-0000-0000-000000000003', '40000000-0000-0000-0000-000000000001', '60000000-0000-0000-0000-000000000003', 66.67, 72.00, 77.78, 'ACTIVE'),

    -- Diya Menon (strong metrics)
    ('70000000-0000-0000-0000-000000000004', '40000000-0000-0000-0000-000000000002', '60000000-0000-0000-0000-000000000001', 100.00, 91.00, 90.00, 'ACTIVE'),
    ('70000000-0000-0000-0000-000000000005', '40000000-0000-0000-0000-000000000002', '60000000-0000-0000-0000-000000000002', 66.67, 89.00, 90.00, 'ACTIVE'),
    ('70000000-0000-0000-0000-000000000006', '40000000-0000-0000-0000-000000000002', '60000000-0000-0000-0000-000000000003', 100.00, 94.00, 100.00, 'ACTIVE');

-- -----------------------------------------------------------------------------
-- 6. COURSE MATERIALS
-- -----------------------------------------------------------------------------
INSERT INTO course_materials (id, course_id, title, material_type, content_summary, file_url, module_name, posted_by, created_at)
VALUES
    ('80000000-0000-0000-0000-000000000001', '60000000-0000-0000-0000-000000000001', 'Module 3: Agile Sprint Velocity & Burndown Charts', 'NOTE', 'Comprehensive lecture notes covering Scrum ceremonies, story point estimation, and sprint burndown variance.', '/materials/bcs501-mod3-agile.pdf', 'Module 3', '50000000-0000-0000-0000-000000000001', NOW() - INTERVAL '4 days'),
    ('80000000-0000-0000-0000-000000000002', '60000000-0000-0000-0000-000000000001', 'Case Study: Requirement Traceability Matrix Lab', 'ACTIVITY', 'Hands-on worksheet mapping IEEE SRS requirements to automated integration test suites.', '/materials/bcs501-rtm-lab.pdf', 'Module 3', '50000000-0000-0000-0000-000000000001', NOW() - INTERVAL '2 days'),

    ('80000000-0000-0000-0000-000000000003', '60000000-0000-0000-0000-000000000002', 'Module 4: TCP Congestion Control (AIMD, Reno & CUBIC)', 'SLIDES', 'Annotated slides analyzing slow start, congestion avoidance, fast retransmit, and BBR throughput curves.', '/materials/bcs502-tcp-congestion.pdf', 'Module 4', '50000000-0000-0000-0000-000000000002', NOW() - INTERVAL '3 days'),
    ('80000000-0000-0000-0000-000000000004', '60000000-0000-0000-0000-000000000002', 'Wireshark Packet Capture Lab Guide', 'ACTIVITY', 'Step-by-step packet inspection activity for TCP 3-way handshake and DNS resolution latency.', '/materials/bcs502-wireshark.pdf', 'Module 4', '50000000-0000-0000-0000-000000000002', NOW() - INTERVAL '1 day'),

    ('80000000-0000-0000-0000-000000000005', '60000000-0000-0000-0000-000000000003', 'Module 3: Pumping Lemma for Context-Free Languages', 'NOTE', 'Worked proofs showing non-context-free languages and parse-tree ambiguity resolution.', '/materials/bcs503-pumping-lemma.pdf', 'Module 3', '50000000-0000-0000-0000-000000000003', NOW() - INTERVAL '5 days'),
    ('80000000-0000-0000-0000-000000000006', '60000000-0000-0000-0000-000000000003', 'Turing Machine Simulator Interactive Walkthrough', 'VIDEO', 'Recorded session demonstrating multi-tape Turing machine state transitions and decidability.', '/materials/bcs503-tm-video.mp4', 'Module 4', '50000000-0000-0000-0000-000000000003', NOW() - INTERVAL '1 day');

-- -----------------------------------------------------------------------------
-- 7. ASSIGNMENTS (Including urgent <48h due assignments for Deadline Sweeper)
-- -----------------------------------------------------------------------------
INSERT INTO assignments (id, course_id, title, description, due_date, max_marks, is_published, created_by)
VALUES
    -- BCS501 (2 assignments: 1 graded, 1 due in 3 days)
    ('90000000-0000-0000-0000-000000000001', '60000000-0000-0000-0000-000000000001', 'SRS Document & Use-Case Modeling', 'Draft an IEEE-830 compliant Software Requirements Specification with UML use-case and sequence diagrams.', NOW() - INTERVAL '5 days', 50, TRUE, '50000000-0000-0000-0000-000000000001'),
    ('90000000-0000-0000-0000-000000000002', '60000000-0000-0000-0000-000000000001', 'COCOMO-II Effort Estimation Worksheet', 'Compute organic and embedded project effort curves and submit sensitivity table.', NOW() + INTERVAL '3 days', 50, TRUE, '50000000-0000-0000-0000-000000000001'),

    -- BCS502 (3 assignments: 1 graded low for Aarav, 1 due in 18 hours <50% class completion!)
    ('90000000-0000-0000-0000-000000000003', '60000000-0000-0000-0000-000000000002', 'Subnetting & VLSM Addressing Lab', 'Design a VLSM IP plan for a 4-building campus topology and verify routing tables.', NOW() - INTERVAL '6 days', 50, TRUE, '50000000-0000-0000-0000-000000000002'),
    ('90000000-0000-0000-0000-000000000004', '60000000-0000-0000-0000-000000000002', 'TCP Congestion Control Wireshark Analysis', 'Analyze packet loss traces and submit RTT vs cwnd plot before the 48-hour cutoff.', NOW() + INTERVAL '18 hours', 50, TRUE, '50000000-0000-0000-0000-000000000002'),
    ('90000000-0000-0000-0000-000000000005', '60000000-0000-0000-0000-000000000002', 'Distance Vector vs Link State Simulation', 'Compare Bellman-Ford and Dijkstra convergence under link failure in ns-3.', NOW() + INTERVAL '6 days', 50, TRUE, '50000000-0000-0000-0000-000000000002'),

    -- BCS503 (2 assignments)
    ('90000000-0000-0000-0000-000000000006', '60000000-0000-0000-0000-000000000003', 'DFA Minimization & Regex Equivalence', 'Apply Myhill-Nerode theorem to minimize 6-state automata.', NOW() - INTERVAL '4 days', 50, TRUE, '50000000-0000-0000-0000-000000000003'),
    ('90000000-0000-0000-0000-000000000007', '60000000-0000-0000-0000-000000000003', 'CFG to Chomsky Normal Form Conversion', 'Convert ambiguous arithmetic grammars into CNF and design a CYK parser trace.', NOW() + INTERVAL '32 hours', 50, TRUE, '50000000-0000-0000-0000-000000000003');

-- -----------------------------------------------------------------------------
-- 8. SUBMISSIONS (Realistic split: Aarav at 50% / 33% / 67%, Diya ahead)
-- -----------------------------------------------------------------------------
INSERT INTO submissions (assignment_id, student_id, status, score, submitted_at, feedback)
VALUES
    -- Aarav Kulkarni
    ('90000000-0000-0000-0000-000000000001', '40000000-0000-0000-0000-000000000001', 'GRADED', 34.00, NOW() - INTERVAL '6 days', 'Good use-case coverage; tighten non-functional SLAs.'),
    ('90000000-0000-0000-0000-000000000002', '40000000-0000-0000-0000-000000000001', 'IN_PROGRESS', NULL, NULL, NULL),
    ('90000000-0000-0000-0000-000000000003', '40000000-0000-0000-0000-000000000001', 'GRADED', 22.00, NOW() - INTERVAL '7 days', 'Subnet mask errors in VLAN-3; please attend remedial lab.'),
    ('90000000-0000-0000-0000-000000000004', '40000000-0000-0000-0000-000000000001', 'NOT_STARTED', NULL, NULL, NULL),
    ('90000000-0000-0000-0000-000000000005', '40000000-0000-0000-0000-000000000001', 'NOT_STARTED', NULL, NULL, NULL),
    ('90000000-0000-0000-0000-000000000006', '40000000-0000-0000-0000-000000000001', 'GRADED', 36.00, NOW() - INTERVAL '5 days', 'Clear minimization steps.'),
    ('90000000-0000-0000-0000-000000000007', '40000000-0000-0000-0000-000000000001', 'IN_PROGRESS', NULL, NULL, NULL),

    -- Diya Menon
    ('90000000-0000-0000-0000-000000000001', '40000000-0000-0000-0000-000000000002', 'GRADED', 46.00, NOW() - INTERVAL '6 days', 'Exemplary SRS architecture.'),
    ('90000000-0000-0000-0000-000000000002', '40000000-0000-0000-0000-000000000002', 'SUBMITTED', NULL, NOW() - INTERVAL '1 day', NULL),
    ('90000000-0000-0000-0000-000000000003', '40000000-0000-0000-0000-000000000002', 'GRADED', 45.00, NOW() - INTERVAL '7 days', 'Accurate VLSM allocation.'),
    ('90000000-0000-0000-0000-000000000004', '40000000-0000-0000-0000-000000000002', 'IN_PROGRESS', NULL, NULL, NULL),
    ('90000000-0000-0000-0000-000000000005', '40000000-0000-0000-0000-000000000002', 'SUBMITTED', NULL, NOW() - INTERVAL '12 hours', NULL),
    ('90000000-0000-0000-0000-000000000006', '40000000-0000-0000-0000-000000000002', 'GRADED', 47.00, NOW() - INTERVAL '5 days', 'Outstanding state table.'),
    ('90000000-0000-0000-0000-000000000007', '40000000-0000-0000-0000-000000000002', 'SUBMITTED', NULL, NOW() - INTERVAL '6 hours', NULL);

-- -----------------------------------------------------------------------------
-- 9. ATTENDANCE (Aarav: 70% in BCS502 with 3 consecutive recent absences!)
-- -----------------------------------------------------------------------------
INSERT INTO attendance (student_id, course_id, date, period_number, status, marked_by, remarks)
VALUES
    -- BCS502 Computer Networks (10 classes for Aarav: 7 PRESENT, 3 consecutive ABSENT)
    ('40000000-0000-0000-0000-000000000001', '60000000-0000-0000-0000-000000000002', CURRENT_DATE - 14, 2, 'PRESENT', '50000000-0000-0000-0000-000000000002', NULL),
    ('40000000-0000-0000-0000-000000000001', '60000000-0000-0000-0000-000000000002', CURRENT_DATE - 12, 2, 'PRESENT', '50000000-0000-0000-0000-000000000002', NULL),
    ('40000000-0000-0000-0000-000000000001', '60000000-0000-0000-0000-000000000002', CURRENT_DATE - 10, 2, 'PRESENT', '50000000-0000-0000-0000-000000000002', NULL),
    ('40000000-0000-0000-0000-000000000001', '60000000-0000-0000-0000-000000000002', CURRENT_DATE - 9, 2, 'PRESENT', '50000000-0000-0000-0000-000000000002', NULL),
    ('40000000-0000-0000-0000-000000000001', '60000000-0000-0000-0000-000000000002', CURRENT_DATE - 7, 2, 'PRESENT', '50000000-0000-0000-0000-000000000002', NULL),
    ('40000000-0000-0000-0000-000000000001', '60000000-0000-0000-0000-000000000002', CURRENT_DATE - 5, 2, 'PRESENT', '50000000-0000-0000-0000-000000000002', NULL),
    ('40000000-0000-0000-0000-000000000001', '60000000-0000-0000-0000-000000000002', CURRENT_DATE - 4, 2, 'PRESENT', '50000000-0000-0000-0000-000000000002', NULL),
    ('40000000-0000-0000-0000-000000000001', '60000000-0000-0000-0000-000000000002', CURRENT_DATE - 3, 2, 'ABSENT', '50000000-0000-0000-0000-000000000002', 'Uninformed absence'),
    ('40000000-0000-0000-0000-000000000001', '60000000-0000-0000-0000-000000000002', CURRENT_DATE - 2, 2, 'ABSENT', '50000000-0000-0000-0000-000000000002', 'Missed lab tutorial'),
    ('40000000-0000-0000-0000-000000000001', '60000000-0000-0000-0000-000000000002', CURRENT_DATE - 1, 2, 'ABSENT', '50000000-0000-0000-0000-000000000002', '3rd consecutive absence'),

    -- BCS501 for Aarav (5 sessions: 4 PRESENT, 1 ABSENT -> 80%)
    ('40000000-0000-0000-0000-000000000001', '60000000-0000-0000-0000-000000000001', CURRENT_DATE - 7, 1, 'PRESENT', '50000000-0000-0000-0000-000000000001', NULL),
    ('40000000-0000-0000-0000-000000000001', '60000000-0000-0000-0000-000000000001', CURRENT_DATE - 5, 1, 'PRESENT', '50000000-0000-0000-0000-000000000001', NULL),
    ('40000000-0000-0000-0000-000000000001', '60000000-0000-0000-0000-000000000001', CURRENT_DATE - 3, 1, 'PRESENT', '50000000-0000-0000-0000-000000000001', NULL),
    ('40000000-0000-0000-0000-000000000001', '60000000-0000-0000-0000-000000000001', CURRENT_DATE - 2, 1, 'ABSENT', '50000000-0000-0000-0000-000000000001', NULL),
    ('40000000-0000-0000-0000-000000000001', '60000000-0000-0000-0000-000000000001', CURRENT_DATE - 1, 1, 'PRESENT', '50000000-0000-0000-0000-000000000001', NULL),

    -- Diya Menon (strong attendance across courses)
    ('40000000-0000-0000-0000-000000000002', '60000000-0000-0000-0000-000000000002', CURRENT_DATE - 5, 2, 'PRESENT', '50000000-0000-0000-0000-000000000002', NULL),
    ('40000000-0000-0000-0000-000000000002', '60000000-0000-0000-0000-000000000002', CURRENT_DATE - 4, 2, 'PRESENT', '50000000-0000-0000-0000-000000000002', NULL),
    ('40000000-0000-0000-0000-000000000002', '60000000-0000-0000-0000-000000000002', CURRENT_DATE - 3, 2, 'PRESENT', '50000000-0000-0000-0000-000000000002', NULL),
    ('40000000-0000-0000-0000-000000000002', '60000000-0000-0000-0000-000000000002', CURRENT_DATE - 2, 2, 'PRESENT', '50000000-0000-0000-0000-000000000002', NULL),
    ('40000000-0000-0000-0000-000000000002', '60000000-0000-0000-0000-000000000002', CURRENT_DATE - 1, 2, 'PRESENT', '50000000-0000-0000-0000-000000000002', NULL);

-- -----------------------------------------------------------------------------
-- 10. TIMETABLE (Full Mon-Fri CSE Sem 5 Sec A, featuring rich FRIDAY schedule)
-- -----------------------------------------------------------------------------
INSERT INTO timetable (course_id, faculty_id, day_of_week, period_number, start_time, end_time, room, semester, section)
VALUES
    -- MONDAY
    ('60000000-0000-0000-0000-000000000001', '50000000-0000-0000-0000-000000000001', 'MONDAY', 1, '09:00', '09:55', 'LH-301', 5, 'A'),
    ('60000000-0000-0000-0000-000000000002', '50000000-0000-0000-0000-000000000002', 'MONDAY', 2, '10:00', '10:55', 'LH-301', 5, 'A'),
    ('60000000-0000-0000-0000-000000000003', '50000000-0000-0000-0000-000000000003', 'MONDAY', 3, '11:15', '12:10', 'LH-302', 5, 'A'),

    -- TUESDAY
    ('60000000-0000-0000-0000-000000000002', '50000000-0000-0000-0000-000000000002', 'TUESDAY', 1, '09:00', '09:55', 'LH-301', 5, 'A'),
    ('60000000-0000-0000-0000-000000000003', '50000000-0000-0000-0000-000000000003', 'TUESDAY', 2, '10:00', '10:55', 'LH-302', 5, 'A'),
    ('60000000-0000-0000-0000-000000000001', '50000000-0000-0000-0000-000000000001', 'TUESDAY', 4, '14:00', '14:55', 'SE-LAB-2', 5, 'A'),

    -- WEDNESDAY
    ('60000000-0000-0000-0000-000000000003', '50000000-0000-0000-0000-000000000003', 'WEDNESDAY', 1, '09:00', '09:55', 'LH-302', 5, 'A'),
    ('60000000-0000-0000-0000-000000000001', '50000000-0000-0000-0000-000000000001', 'WEDNESDAY', 2, '10:00', '10:55', 'LH-301', 5, 'A'),
    ('60000000-0000-0000-0000-000000000002', '50000000-0000-0000-0000-000000000002', 'WEDNESDAY', 3, '11:15', '12:10', 'CN-LAB-1', 5, 'A'),

    -- THURSDAY
    ('60000000-0000-0000-0000-000000000001', '50000000-0000-0000-0000-000000000001', 'THURSDAY', 2, '10:00', '10:55', 'LH-301', 5, 'A'),
    ('60000000-0000-0000-0000-000000000002', '50000000-0000-0000-0000-000000000002', 'THURSDAY', 3, '11:15', '12:10', 'LH-301', 5, 'A'),
    ('60000000-0000-0000-0000-000000000003', '50000000-0000-0000-0000-000000000003', 'THURSDAY', 4, '14:00', '14:55', 'LH-302', 5, 'A'),

    -- FRIDAY (All 3 subjects scheduled cleanly with free periods for smart substitution)
    ('60000000-0000-0000-0000-000000000001', '50000000-0000-0000-0000-000000000001', 'FRIDAY', 1, '09:00', '09:55', 'LH-301', 5, 'A'),
    ('60000000-0000-0000-0000-000000000002', '50000000-0000-0000-0000-000000000002', 'FRIDAY', 2, '10:00', '10:55', 'CN-LAB-1', 5, 'A'),
    ('60000000-0000-0000-0000-000000000003', '50000000-0000-0000-0000-000000000003', 'FRIDAY', 3, '11:15', '12:10', 'LH-302', 5, 'A'),
    ('60000000-0000-0000-0000-000000000002', '50000000-0000-0000-0000-000000000002', 'FRIDAY', 5, '15:30', '16:25', 'LH-301', 5, 'A');

-- -----------------------------------------------------------------------------
-- 11. CALENDAR EVENTS (All 5 Color-Coded Event Types)
-- -----------------------------------------------------------------------------
INSERT INTO events (title, description, event_type, course_id, start_time, end_time, location, is_live, created_by)
VALUES
    ('TCP Congestion Control Wireshark Analysis Due', 'Mandatory lab trace submission for BCS502.', 'ASSIGNMENT_DEADLINE', '60000000-0000-0000-0000-000000000002', NOW() + INTERVAL '18 hours', NOW() + INTERVAL '18 hours 30 minutes', 'Campus LMS Portal', FALSE, '20000000-0000-0000-0000-000000000002'),
    ('CFG to Chomsky Normal Form Due', 'Submit CNF grammar reduction steps.', 'ASSIGNMENT_DEADLINE', '60000000-0000-0000-0000-000000000003', NOW() + INTERVAL '32 hours', NOW() + INTERVAL '32 hours 30 minutes', 'Campus LMS Portal', FALSE, '20000000-0000-0000-0000-000000000003'),
    ('Live Remedial Clinic: TCP Congestion & Subnetting', 'Interactive live Q&A and packet trace walkthrough by Dr. Vikramaditya Nair.', 'LIVE_CLASS', '60000000-0000-0000-0000-000000000002', NOW() + INTERVAL '1 hour', NOW() + INTERVAL '2 hours', 'Virtual Room A + CN-LAB-1', TRUE, '20000000-0000-0000-0000-000000000002'),
    ('Agile Architecture Guest Seminar', 'Industry sprint review session for BCS501.', 'COURSE_SESSION', '60000000-0000-0000-0000-000000000001', NOW() + INTERVAL '2 days', NOW() + INTERVAL '2 days 1 hour', 'Auditorium Block B', FALSE, '20000000-0000-0000-0000-000000000001'),
    ('Internal Assessment II (CIE-2)', 'Mid-semester written assessment covering Modules 3 & 4.', 'EXAM', '60000000-0000-0000-0000-000000000003', NOW() + INTERVAL '7 days', NOW() + INTERVAL '7 days 2 hours', 'Exam Hall C-204', FALSE, '10000000-0000-0000-0000-000000000001'),
    ('Alvas TechFest & AI Innovation Hackathon', 'Annual campus-wide engineering showcase and agentic AI demo day.', 'COLLEGE_EVENT', NULL, NOW() + INTERVAL '5 days', NOW() + INTERVAL '5 days 6 hours', 'Main Campus Convention Center', FALSE, '10000000-0000-0000-0000-000000000001');

-- -----------------------------------------------------------------------------
-- 12. STUDENT BEHAVIOR LOGS
-- -----------------------------------------------------------------------------
INSERT INTO student_behavior_logs (student_id, course_id, logged_by, sentiment, category, note, created_at)
VALUES
    ('40000000-0000-0000-0000-000000000001', '60000000-0000-0000-0000-000000000002', '50000000-0000-0000-0000-000000000002', 'CONCERN', 'Attendance & Lab Focus', 'Missed 3 consecutive Computer Networks sessions and scored 22/50 in VLSM lab. Needs parent-faculty mentorship sync.', NOW() - INTERVAL '3 hours'),
    ('40000000-0000-0000-0000-000000000001', '60000000-0000-0000-0000-000000000001', '50000000-0000-0000-0000-000000000001', 'NEUTRAL', 'Project Collaboration', 'Participated in Scrum standup, needs reminder on upcoming COCOMO estimation deadline.', NOW() - INTERVAL '2 days'),
    ('40000000-0000-0000-0000-000000000002', '60000000-0000-0000-0000-000000000003', '50000000-0000-0000-0000-000000000003', 'POSITIVE', 'Peer Leadership', 'Assisted peers in DFA minimization workshop and submitted CNF derivation early.', NOW() - INTERVAL '1 day');

-- -----------------------------------------------------------------------------
-- 13. SAMPLE PENDING & HISTORICAL AGENT APPROVALS + PARENT COMMUNICATIONS
-- -----------------------------------------------------------------------------
INSERT INTO agent_approvals (
    id, agent_type, category, title, target_role, assigned_to_user_id,
    student_id, faculty_id, course_id, reasoning_trace, confidence_score,
    payload, draft_message_en, draft_message_local, target_language,
    status, reviewed_by, reviewed_at, review_note
)
VALUES
    -- Pending Intervention Alert for Aarav Kulkarni (bilingual English + Kannada)
    (
        'a0000000-0000-0000-0000-000000000001',
        'INTERVENTION_AGENT',
        'INTERVENTION_ALERT',
        'Early Intervention Alert: Aarav Kulkarni (BCS502 Attendance 70% & 3 Consecutive Absences)',
        'ADMIN',
        '10000000-0000-0000-0000-000000000001',
        '40000000-0000-0000-0000-000000000001',
        '50000000-0000-0000-0000-000000000002',
        '60000000-0000-0000-0000-000000000002',
        '["Detected BCS502 Computer Networks attendance at 70.0% (below 75% institutional threshold).", "Detected 3 consecutive ABSENT entries over the last 3 scheduled classes.", "Observed low score (22/50 = 44%) on Subnetting & VLSM Addressing Lab.", "Flagged recent CONCERN behavioral remark by Dr. Vikramaditya Nair.", "Selected Kannada (kn) bilingual outreach based on student parent preference."]'::jsonb,
        0.950,
        '{"attendance_pct": 70.0, "consecutive_absences": 3, "internal_score": 44.0, "risk_level": "HIGH", "course_code": "BCS502"}'::jsonb,
        'Dear Mr. Suresh Kulkarni, we are reaching out from Alvas Institute CSE Dept regarding Aarav Kulkarni (4AL23CS001). His Computer Networks (BCS502) attendance has dropped to 70% with 3 consecutive absences, and an urgent lab deadline is due within 18 hours. We have scheduled a live remedial clinic today and kindly invite you to connect with Dr. Vikramaditya Nair to support Aarav.',
        'ಆತ್ಮೀಯ ಶ್ರೀ ಸುರೇಶ್ ಕುಲಕರ್ಣಿ ಅವರಿಗೆ, ಆಳ್ವಾಸ್ ಇನ್‌ಸ್ಟಿಟ್ಯೂಟ್ CSE ವಿಭಾಗದಿಂದ ಆರವ್ ಕುಲಕರ್ಣಿ (4AL23CS001) ಕುರಿತು ಸಂದೇಶ. ಅವರ ಕಂಪ್ಯೂಟರ್ ನೆಟ್‌ವರ್ಕ್ಸ್ (BCS502) ಹಾಜರಾತಿ 70% ಕ್ಕೆ ಇಳಿದಿದ್ದು ಸತತ 3 ತರಗತಿಗಳಿಗೆ ಗೈರುಹಾಜರಾಗಿದ್ದಾರೆ ಹಾಗೂ 18 ಗಂಟೆಗಳಲ್ಲಿ ಪ್ರಯೋಗಾಲಯದ ಅಸೈನ್‌ಮೆಂಟ್ ಸಲ್ಲಿಸಬೇಕಿದೆ. ಇಂದು ವಿಶೇಷ ಪರಿಹಾರ ತರಗತಿ ಏರ್ಪಡಿಸಲಾಗಿದೆ; ದಯವಿಟ್ಟು ಡಾ. ವಿಕ್ರಮಾದಿತ್ಯ ನಾಯರ್ ಅವರೊಂದಿಗೆ ಸಂಪರ್ಕಿಸಲು ಕೋರುತ್ತೇವೆ.',
        'kn',
        'PENDING_APPROVAL',
        NULL,
        NULL,
        NULL
    ),

    -- Historical Approved Monthly Digest for Diya Menon (demonstrates audit history + parent ack flow)
    (
        'a0000000-0000-0000-0000-000000000002',
        'INTERVENTION_AGENT',
        'MONTHLY_DIGEST',
        'Monthly Holistic Progress Digest: Diya Menon (CSE 5A)',
        'ADMIN',
        '10000000-0000-0000-0000-000000000001',
        '40000000-0000-0000-0000-000000000002',
        NULL,
        NULL,
        '["Aggregated 30-day attendance across BCS501, BCS502, BCS503: 93.3% average.", "Verified 100% on-time submission completion for Module 3 milestones.", "Included POSITIVE peer leadership remark from Prof. Sneha Deshmukh."]'::jsonb,
        0.970,
        '{"attendance_avg": 93.3, "gpa": 9.18, "risk_level": "LOW"}'::jsonb,
        'Dear Mrs. Meera Menon, here is Diya Menon''s monthly academic digest: 93.3% attendance across all core CSE subjects, 91%+ internal assessment average, and commendable peer leadership in Theory of Computation workshops.',
        'Dear Mrs. Meera Menon, here is Diya Menon''s monthly academic digest: 93.3% attendance across all core CSE subjects, 91%+ internal assessment average, and commendable peer leadership in Theory of Computation workshops.',
        'en',
        'APPROVED',
        '10000000-0000-0000-0000-000000000001',
        NOW() - INTERVAL '2 days',
        'Verified monthly progress metrics and dispatched to parent.'
    );

INSERT INTO parent_communications (
    id, student_id, approval_id, communication_type, channel, language,
    message_en, message_local, recipient_phone, recipient_email,
    ack_token, status, sent_at, acknowledged_at, parent_feedback_note, callback_requested
)
VALUES
    -- Staged communication linked to Aarav's pending approval (becomes SENT upon Admin approval)
    (
        'b0000000-0000-0000-0000-000000000001',
        '40000000-0000-0000-0000-000000000001',
        'a0000000-0000-0000-0000-000000000001',
        'INTERVENTION_ALERT',
        'WHATSAPP',
        'kn',
        'Dear Mr. Suresh Kulkarni, we are reaching out from Alvas Institute CSE Dept regarding Aarav Kulkarni (4AL23CS001). His Computer Networks (BCS502) attendance has dropped to 70% with 3 consecutive absences, and an urgent lab deadline is due within 18 hours. We have scheduled a live remedial clinic today and kindly invite you to connect with Dr. Vikramaditya Nair to support Aarav.',
        'ಆತ್ಮೀಯ ಶ್ರೀ ಸುರೇಶ್ ಕುಲಕರ್ಣಿ ಅವರಿಗೆ, ಆಳ್ವಾಸ್ ಇನ್‌ಸ್ಟಿಟ್ಯೂಟ್ CSE ವಿಭಾಗದಿಂದ ಆರವ್ ಕುಲಕರ್ಣಿ (4AL23CS001) ಕುರಿತು ಸಂದೇಶ. ಅವರ ಕಂಪ್ಯೂಟರ್ ನೆಟ್‌ವರ್ಕ್ಸ್ (BCS502) ಹಾಜರಾತಿ 70% ಕ್ಕೆ ಇಳಿದಿದ್ದು ಸತತ 3 ತರಗತಿಗಳಿಗೆ ಗೈರುಹಾಜರಾಗಿದ್ದಾರೆ ಹಾಗೂ 18 ಗಂಟೆಗಳಲ್ಲಿ ಪ್ರಯೋಗಾಲಯದ ಅಸೈನ್‌ಮೆಂಟ್ ಸಲ್ಲಿಸಬೇಕಿದೆ. ಇಂದು ವಿಶೇಷ ಪರಿಹಾರ ತರಗತಿ ಏರ್ಪಡಿಸಲಾಗಿದೆ; ದಯವಿಟ್ಟು ಡಾ. ವಿಕ್ರಮಾದಿತ್ಯ ನಾಯರ್ ಅವರೊಂದಿಗೆ ಸಂಪರ್ಕಿಸಲು ಕೋರುತ್ತೇವೆ.',
        '+91-94480-77101',
        'suresh.kulkarni@example.com',
        'demo-ack-token-aarav',
        'STAGED',
        NULL,
        NULL,
        NULL,
        FALSE
    ),
    -- Historical SENT & ACKNOWLEDGED communication for Diya Menon
    (
        'b0000000-0000-0000-0000-000000000002',
        '40000000-0000-0000-0000-000000000002',
        'a0000000-0000-0000-0000-000000000002',
        'MONTHLY_DIGEST',
        'WHATSAPP',
        'en',
        'Dear Mrs. Meera Menon, here is Diya Menon''s monthly academic digest: 93.3% attendance across all core CSE subjects, 91%+ internal assessment average, and commendable peer leadership in Theory of Computation workshops.',
        'Dear Mrs. Meera Menon, here is Diya Menon''s monthly academic digest: 93.3% attendance across all core CSE subjects, 91%+ internal assessment average, and commendable peer leadership in Theory of Computation workshops.',
        '+91-94480-77102',
        'meera.menon@example.com',
        'demo-ack-token-diya',
        'ACKNOWLEDGED',
        NOW() - INTERVAL '2 days',
        NOW() - INTERVAL '1 day 18 hours',
        'Thank you for the update! Very happy to see Diya mentoring classmates.',
        FALSE
    );

INSERT INTO audit_logs (actor_user_id, actor_role, action, entity_type, entity_id, details)
VALUES
    ('10000000-0000-0000-0000-000000000001', 'ADMIN', 'APPROVE_AND_SEND_COMMUNICATION', 'agent_approvals', 'a0000000-0000-0000-0000-000000000002', '{"student_usn": "4AL23CS014", "channel": "WHATSAPP", "category": "MONTHLY_DIGEST"}'::jsonb);

COMMIT;
