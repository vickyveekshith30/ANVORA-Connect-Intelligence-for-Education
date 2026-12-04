-- =============================================================================
-- CampusPulse AI: Smart School/College Management & Intervention Assistant
-- PostgreSQL / Supabase Relational Schema & Row-Level Security (RLS)
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- -----------------------------------------------------------------------------
-- 1. ENUMS
-- -----------------------------------------------------------------------------
DO $$ BEGIN
    CREATE TYPE user_role AS ENUM ('STUDENT', 'FACULTY', 'ADMIN');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE language_code AS ENUM ('en', 'kn', 'hi');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE risk_level_type AS ENUM ('LOW', 'MEDIUM', 'MODERATE', 'HIGH', 'CRITICAL');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
ALTER TYPE risk_level_type ADD VALUE IF NOT EXISTS 'MODERATE';

DO $$ BEGIN
    CREATE TYPE material_type AS ENUM ('NOTE', 'ACTIVITY', 'VIDEO', 'SLIDES');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE submission_status AS ENUM ('NOT_STARTED', 'IN_PROGRESS', 'SUBMITTED', 'GRADED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE attendance_status AS ENUM ('PRESENT', 'ABSENT', 'LATE');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE event_type AS ENUM (
        'ASSIGNMENT_DEADLINE',
        'COURSE_SESSION',
        'LIVE_CLASS',
        'EXAM',
        'COLLEGE_EVENT'
    );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE behavior_sentiment AS ENUM ('POSITIVE', 'NEUTRAL', 'CONCERN');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE communication_type AS ENUM (
        'INTERVENTION_ALERT',
        'MONTHLY_DIGEST',
        'DEADLINE_NUDGE'
    );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE communication_channel AS ENUM ('WHATSAPP', 'SMS', 'EMAIL');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE communication_status AS ENUM (
        'STAGED',
        'SENT',
        'ACKNOWLEDGED',
        'FAILED'
    );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE agent_type AS ENUM (
        'INTERVENTION_AGENT',
        'SUBSTITUTION_AGENT',
        'DEADLINE_AGENT'
    );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE approval_category AS ENUM (
        'INTERVENTION_ALERT',
        'MONTHLY_DIGEST',
        'SMART_SUBSTITUTION',
        'DEADLINE_ALERT'
    );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
    CREATE TYPE approval_status AS ENUM (
        'PENDING_APPROVAL',
        'APPROVED',
        'REJECTED',
        'EXECUTED'
    );
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- -----------------------------------------------------------------------------
-- 2. CORE IDENTITY & ACADEMIC TABLES
-- -----------------------------------------------------------------------------

-- Authenticated users ONLY: STUDENT, FACULTY, ADMIN.
-- Parents do NOT have login accounts or entries in `users`.
CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    full_name TEXT NOT NULL,
    role user_role NOT NULL,
    preferred_language language_code NOT NULL DEFAULT 'en',
    avatar_url TEXT,
    phone TEXT,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS students (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    usn TEXT UNIQUE NOT NULL,
    dob DATE NOT NULL,
    department TEXT NOT NULL,
    semester INTEGER NOT NULL CHECK (semester BETWEEN 1 AND 8),
    section TEXT NOT NULL,
    parent_name TEXT NOT NULL,
    parent_phone TEXT NOT NULL,
    parent_email TEXT NOT NULL,
    gpa NUMERIC(4,2) NOT NULL DEFAULT 0.00,
    risk_level risk_level_type NOT NULL DEFAULT 'LOW',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS faculty (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    employee_id TEXT UNIQUE NOT NULL,
    department TEXT NOT NULL,
    designation TEXT NOT NULL DEFAULT 'Assistant Professor',
    is_on_leave BOOLEAN NOT NULL DEFAULT FALSE,
    leave_date DATE,
    max_daily_periods INTEGER NOT NULL DEFAULT 4 CHECK (max_daily_periods BETWEEN 1 AND 8),
    subjects_qualified TEXT[] NOT NULL DEFAULT '{}',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS courses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code TEXT NOT NULL,
    title TEXT NOT NULL,
    department TEXT NOT NULL,
    semester INTEGER NOT NULL CHECK (semester BETWEEN 1 AND 8),
    section TEXT NOT NULL,
    faculty_id UUID NOT NULL REFERENCES faculty(id) ON DELETE RESTRICT,
    credits INTEGER NOT NULL DEFAULT 4,
    description TEXT NOT NULL DEFAULT '',
    color_theme TEXT NOT NULL DEFAULT 'indigo',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (code, semester, section)
);

CREATE TABLE IF NOT EXISTS enrollments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    course_id UUID NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    completion_pct NUMERIC(5,2) NOT NULL DEFAULT 0.00 CHECK (completion_pct BETWEEN 0 AND 100),
    internal_score NUMERIC(5,2) NOT NULL DEFAULT 0.00 CHECK (internal_score BETWEEN 0 AND 100),
    attendance_pct NUMERIC(5,2) NOT NULL DEFAULT 100.00 CHECK (attendance_pct BETWEEN 0 AND 100),
    status TEXT NOT NULL DEFAULT 'ACTIVE',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (student_id, course_id)
);

-- -----------------------------------------------------------------------------
-- 3. COURSE CONTENT, ASSIGNMENTS, SUBMISSIONS & ATTENDANCE
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS course_materials (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    course_id UUID NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    material_type material_type NOT NULL DEFAULT 'NOTE',
    content_summary TEXT NOT NULL,
    file_url TEXT,
    module_name TEXT NOT NULL DEFAULT 'Module 1',
    posted_by UUID NOT NULL REFERENCES faculty(id) ON DELETE RESTRICT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS assignments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    course_id UUID NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    description TEXT NOT NULL,
    due_date TIMESTAMPTZ NOT NULL,
    max_marks NUMERIC(6,2) NOT NULL DEFAULT 100.00,
    is_published BOOLEAN NOT NULL DEFAULT TRUE,
    created_by UUID NOT NULL REFERENCES faculty(id) ON DELETE RESTRICT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS submissions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    assignment_id UUID NOT NULL REFERENCES assignments(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    status submission_status NOT NULL DEFAULT 'NOT_STARTED',
    score NUMERIC(6,2),
    submitted_at TIMESTAMPTZ,
    feedback TEXT,
    submission_url TEXT,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (assignment_id, student_id)
);

CREATE TABLE IF NOT EXISTS attendance (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    course_id UUID NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    date DATE NOT NULL,
    period_number INTEGER NOT NULL DEFAULT 1 CHECK (period_number BETWEEN 1 AND 8),
    status attendance_status NOT NULL,
    marked_by UUID REFERENCES faculty(id) ON DELETE SET NULL,
    remarks TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (student_id, course_id, date, period_number)
);

-- -----------------------------------------------------------------------------
-- 4. TIMETABLE & CALENDAR EVENTS
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS timetable (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    course_id UUID NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
    faculty_id UUID NOT NULL REFERENCES faculty(id) ON DELETE RESTRICT,
    substitute_faculty_id UUID REFERENCES faculty(id) ON DELETE SET NULL,
    day_of_week TEXT NOT NULL CHECK (
        day_of_week IN ('MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY')
    ),
    period_number INTEGER NOT NULL CHECK (period_number BETWEEN 1 AND 8),
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    room TEXT NOT NULL,
    semester INTEGER NOT NULL CHECK (semester BETWEEN 1 AND 8),
    section TEXT NOT NULL,
    is_substituted BOOLEAN NOT NULL DEFAULT FALSE,
    substitution_date DATE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (semester, section, day_of_week, period_number)
);

CREATE TABLE IF NOT EXISTS events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    event_type event_type NOT NULL,
    course_id UUID REFERENCES courses(id) ON DELETE CASCADE,
    start_time TIMESTAMPTZ NOT NULL,
    end_time TIMESTAMPTZ NOT NULL,
    location TEXT NOT NULL DEFAULT 'Campus',
    is_live BOOLEAN NOT NULL DEFAULT FALSE,
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- -----------------------------------------------------------------------------
-- 5. BEHAVIOR LOGS, HITL APPROVALS, PARENT LEDGER & AUDIT LOGS
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS student_behavior_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    course_id UUID REFERENCES courses(id) ON DELETE SET NULL,
    logged_by UUID NOT NULL REFERENCES faculty(id) ON DELETE RESTRICT,
    sentiment behavior_sentiment NOT NULL,
    category TEXT NOT NULL DEFAULT 'Classroom Engagement',
    note TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS agent_approvals (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    agent_type agent_type NOT NULL,
    category approval_category NOT NULL,
    title TEXT NOT NULL,
    target_role user_role NOT NULL DEFAULT 'ADMIN',
    assigned_to_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    student_id UUID REFERENCES students(id) ON DELETE CASCADE,
    faculty_id UUID REFERENCES faculty(id) ON DELETE CASCADE,
    course_id UUID REFERENCES courses(id) ON DELETE CASCADE,
    reasoning_trace JSONB NOT NULL DEFAULT '[]'::jsonb,
    confidence_score NUMERIC(4,3) NOT NULL DEFAULT 0.900 CHECK (confidence_score BETWEEN 0 AND 1),
    payload JSONB NOT NULL DEFAULT '{}'::jsonb,
    draft_message_en TEXT NOT NULL DEFAULT '',
    draft_message_local TEXT NOT NULL DEFAULT '',
    target_language language_code NOT NULL DEFAULT 'en',
    status approval_status NOT NULL DEFAULT 'PENDING_APPROVAL',
    reviewed_by UUID REFERENCES users(id) ON DELETE SET NULL,
    reviewed_at TIMESTAMPTZ,
    review_note TEXT,
    audit_log JSONB NOT NULL DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS parent_communications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id UUID NOT NULL REFERENCES students(id) ON DELETE CASCADE,
    approval_id UUID REFERENCES agent_approvals(id) ON DELETE SET NULL,
    communication_type communication_type NOT NULL,
    channel communication_channel NOT NULL DEFAULT 'WHATSAPP',
    language language_code NOT NULL DEFAULT 'en',
    message_en TEXT NOT NULL,
    message_local TEXT NOT NULL,
    recipient_phone TEXT NOT NULL,
    recipient_email TEXT NOT NULL,
    ack_token TEXT UNIQUE NOT NULL,
    status communication_status NOT NULL DEFAULT 'STAGED',
    sent_at TIMESTAMPTZ,
    acknowledged_at TIMESTAMPTZ,
    parent_feedback_note TEXT,
    callback_requested BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    actor_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    actor_role TEXT NOT NULL,
    action TEXT NOT NULL,
    entity_type TEXT NOT NULL,
    entity_id UUID,
    details JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    message TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'GENERAL',
    link_url TEXT,
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- -----------------------------------------------------------------------------
-- 6. PERFORMANCE INDEXES
-- -----------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_students_user_id ON students(user_id);
CREATE INDEX IF NOT EXISTS idx_students_sem_sec ON students(semester, section);
CREATE INDEX IF NOT EXISTS idx_faculty_user_id ON faculty(user_id);
CREATE INDEX IF NOT EXISTS idx_courses_faculty_id ON courses(faculty_id);
CREATE INDEX IF NOT EXISTS idx_enrollments_student_id ON enrollments(student_id);
CREATE INDEX IF NOT EXISTS idx_enrollments_course_id ON enrollments(course_id);
CREATE INDEX IF NOT EXISTS idx_submissions_student_id ON submissions(student_id);
CREATE INDEX IF NOT EXISTS idx_submissions_assignment_id ON submissions(assignment_id);
CREATE INDEX IF NOT EXISTS idx_attendance_student_course ON attendance(student_id, course_id, date DESC);
CREATE INDEX IF NOT EXISTS idx_timetable_day_sem_sec ON timetable(day_of_week, semester, section);
CREATE INDEX IF NOT EXISTS idx_events_start_time ON events(start_time);
CREATE INDEX IF NOT EXISTS idx_behavior_student ON student_behavior_logs(student_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_parent_comm_token ON parent_communications(ack_token);
CREATE INDEX IF NOT EXISTS idx_parent_comm_student ON parent_communications(student_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_agent_approvals_status ON agent_approvals(status, category, created_at DESC);

-- -----------------------------------------------------------------------------
-- 7. ROW-LEVEL SECURITY (RLS) HELPER FUNCTIONS & POLICIES
-- -----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS user_role
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
    SELECT role FROM public.users WHERE id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION public.current_student_id()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
    SELECT id FROM public.students WHERE user_id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION public.current_faculty_id()
RETURNS UUID
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
    SELECT id FROM public.faculty WHERE user_id = auth.uid();
$$;

CREATE OR REPLACE FUNCTION public.faculty_teaches_student(target_student_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.enrollments e
        JOIN public.courses c ON c.id = e.course_id
        JOIN public.faculty f ON f.id = c.faculty_id
        WHERE e.student_id = target_student_id
          AND f.user_id = auth.uid()
    );
$$;

-- Enable RLS on required sensitive tables
ALTER TABLE students ENABLE ROW LEVEL SECURITY;
ALTER TABLE submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE student_behavior_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE parent_communications ENABLE ROW LEVEL SECURITY;
ALTER TABLE agent_approvals ENABLE ROW LEVEL SECURITY;

-- ---- RLS: students ----
DROP POLICY IF EXISTS students_select_self_or_staff ON students;
CREATE POLICY students_select_self_or_staff ON students
    FOR SELECT
    USING (
        public.current_user_role() = 'ADMIN'
        OR user_id = auth.uid()
        OR (
            public.current_user_role() = 'FACULTY'
            AND public.faculty_teaches_student(id)
        )
    );

DROP POLICY IF EXISTS students_admin_modify ON students;
CREATE POLICY students_admin_modify ON students
    FOR ALL
    USING (public.current_user_role() = 'ADMIN')
    WITH CHECK (public.current_user_role() = 'ADMIN');

-- ---- RLS: submissions ----
DROP POLICY IF EXISTS submissions_student_select_own ON submissions;
CREATE POLICY submissions_student_select_own ON submissions
    FOR SELECT
    USING (
        public.current_user_role() = 'ADMIN'
        OR student_id = public.current_student_id()
        OR (
            public.current_user_role() = 'FACULTY'
            AND EXISTS (
                SELECT 1
                FROM assignments a
                JOIN courses c ON c.id = a.course_id
                WHERE a.id = submissions.assignment_id
                  AND c.faculty_id = public.current_faculty_id()
            )
        )
    );

DROP POLICY IF EXISTS submissions_student_upsert_own ON submissions;
CREATE POLICY submissions_student_upsert_own ON submissions
    FOR INSERT
    WITH CHECK (
        public.current_user_role() = 'ADMIN'
        OR student_id = public.current_student_id()
    );

DROP POLICY IF EXISTS submissions_student_or_faculty_update ON submissions;
CREATE POLICY submissions_student_or_faculty_update ON submissions
    FOR UPDATE
    USING (
        public.current_user_role() = 'ADMIN'
        OR student_id = public.current_student_id()
        OR (
            public.current_user_role() = 'FACULTY'
            AND EXISTS (
                SELECT 1
                FROM assignments a
                JOIN courses c ON c.id = a.course_id
                WHERE a.id = submissions.assignment_id
                  AND c.faculty_id = public.current_faculty_id()
            )
        )
    )
    WITH CHECK (
        public.current_user_role() = 'ADMIN'
        OR student_id = public.current_student_id()
        OR (
            public.current_user_role() = 'FACULTY'
            AND EXISTS (
                SELECT 1
                FROM assignments a
                JOIN courses c ON c.id = a.course_id
                WHERE a.id = submissions.assignment_id
                  AND c.faculty_id = public.current_faculty_id()
            )
        )
    );

-- ---- RLS: student_behavior_logs ----
-- Faculty see logs for students in their courses; Admin sees all;
-- Students can only read their own POSITIVE/NEUTRAL praise notes (internal CONCERN drafts remain staff-only).
DROP POLICY IF EXISTS behavior_logs_select_policy ON student_behavior_logs;
CREATE POLICY behavior_logs_select_policy ON student_behavior_logs
    FOR SELECT
    USING (
        public.current_user_role() = 'ADMIN'
        OR (
            public.current_user_role() = 'FACULTY'
            AND (
                logged_by = public.current_faculty_id()
                OR public.faculty_teaches_student(student_id)
            )
        )
        OR (
            student_id = public.current_student_id()
            AND sentiment IN ('POSITIVE', 'NEUTRAL')
        )
    );

DROP POLICY IF EXISTS behavior_logs_staff_insert ON student_behavior_logs;
CREATE POLICY behavior_logs_staff_insert ON student_behavior_logs
    FOR INSERT
    WITH CHECK (
        public.current_user_role() = 'ADMIN'
        OR (
            public.current_user_role() = 'FACULTY'
            AND logged_by = public.current_faculty_id()
            AND public.faculty_teaches_student(student_id)
        )
    );

-- ---- RLS: parent_communications ----
-- Strict isolation: Admin manages all; Faculty can read logs for their assigned students;
-- Students cannot view or tamper with parent outreach ledger; Parents acknowledge ONLY via
-- backend service-role signed magic-link token endpoints (/api/v1/parent-ack/{token}).
DROP POLICY IF EXISTS parent_comm_staff_select ON parent_communications;
CREATE POLICY parent_comm_staff_select ON parent_communications
    FOR SELECT
    USING (
        public.current_user_role() = 'ADMIN'
        OR (
            public.current_user_role() = 'FACULTY'
            AND public.faculty_teaches_student(student_id)
        )
    );

DROP POLICY IF EXISTS parent_comm_admin_manage ON parent_communications;
CREATE POLICY parent_comm_admin_manage ON parent_communications
    FOR ALL
    USING (public.current_user_role() = 'ADMIN')
    WITH CHECK (public.current_user_role() = 'ADMIN');

-- ---- RLS: agent_approvals ----
-- Students have ZERO access to AI approval staging queues.
-- Faculty see approvals assigned to them or to their courses/role; Admin manages all.
DROP POLICY IF EXISTS agent_approvals_staff_select ON agent_approvals;
CREATE POLICY agent_approvals_staff_select ON agent_approvals
    FOR SELECT
    USING (
        public.current_user_role() = 'ADMIN'
        OR (
            public.current_user_role() = 'FACULTY'
            AND (
                assigned_to_user_id = auth.uid()
                OR (
                    target_role = 'FACULTY'
                    AND (
                        course_id IS NULL
                        OR EXISTS (
                            SELECT 1 FROM courses c
                            WHERE c.id = agent_approvals.course_id
                              AND c.faculty_id = public.current_faculty_id()
                        )
                    )
                )
            )
        )
    );

DROP POLICY IF EXISTS agent_approvals_staff_update ON agent_approvals;
CREATE POLICY agent_approvals_staff_update ON agent_approvals
    FOR UPDATE
    USING (
        public.current_user_role() = 'ADMIN'
        OR (
            public.current_user_role() = 'FACULTY'
            AND target_role = 'FACULTY'
            AND (
                assigned_to_user_id = auth.uid()
                OR EXISTS (
                    SELECT 1 FROM courses c
                    WHERE c.id = agent_approvals.course_id
                      AND c.faculty_id = public.current_faculty_id()
                )
            )
        )
    )
    WITH CHECK (
        public.current_user_role() = 'ADMIN'
        OR (
            public.current_user_role() = 'FACULTY'
            AND target_role = 'FACULTY'
        )
    );

DROP POLICY IF EXISTS agent_approvals_admin_insert_delete ON agent_approvals;
CREATE POLICY agent_approvals_admin_insert_delete ON agent_approvals
    FOR INSERT
    WITH CHECK (public.current_user_role() IN ('ADMIN', 'FACULTY'));
