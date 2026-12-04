# CampusPulse AI — Smart School/College Management & Intervention Assistant

> **Hackathon Track:** Agentic AI & Automation  
> **Stack:** Next.js App Router (TypeScript + Tailwind CSS) • Python FastAPI + LangGraph + Gemini API • PostgreSQL / Supabase SQL + RLS (with zero-config persistent local SQLite demo fallback)

---

## 1. Architecture Overview

CampusPulse AI unifies **Student**, **Faculty**, and **Admin** operations with **three autonomous LangGraph AI agents** and **Human-in-the-Loop (HITL)** governance:

1. **Database Layer (`/database/`):**
   - [`database/schema.sql`](database/schema.sql): Complete PostgreSQL / Supabase schema with enums, 16 relational tables (`users`, `students`, `faculty`, `courses`, `enrollments`, `course_materials`, `assignments`, `submissions`, `attendance`, `timetable`, `events`, `student_behavior_logs`, `agent_approvals`, `parent_communications`, `audit_logs`, `notifications`), and **Row-Level Security (RLS)** policies for `students`, `submissions`, `student_behavior_logs`, `parent_communications`, and `agent_approvals`.
   - [`database/seed.sql`](database/seed.sql): Realistic seed data featuring 1 Admin (`Dr. Kavitha Rao`), 3 Faculty (`Prof. Rajeshwari Hegde`, `Dr. Vikramaditya Nair`, `Prof. Sneha Deshmukh`), 2 Students (`Aarav Kulkarni` with `preferred_language = 'kn'` & borderline/at-risk metrics, plus `Diya Menon`), 3 CSE Sem 5 Section A courses (`BCS501`, `BCS502`, `BCS503`), Friday timetable slots, behavioral logs, and staged/historical approvals.
   - Zero-config persistence: When `SUPABASE_URL` / `DATABASE_URL` are omitted, the FastAPI repository automatically runs a persistent seeded SQLite database (`backend/data/campus_pulse.db`) mirroring `schema.sql` & `seed.sql` so demos work offline out-of-the-box.

2. **Backend & Agentic AI Layer (`/backend/`):**
   - FastAPI (`backend/app/main.py`) with JWT + PBKDF2 RBAC (`STUDENT`, `FACULTY`, `ADMIN`).
   - **3 LangGraph StateGraph Agents** (`backend/app/agents/`) with LangChain `@tool` calling and `google-genai` Gemini API integration + deterministic bilingual fallback (`en`, `kn`, `hi`):
     - **Early Student Intervention & Monthly Digest Agent** (`intervention_agent.py`): Triggers on attendance `< 75%`, consecutive absences `>= 3`, grade drops, `CONCERN` behavior notes, or `/api/v1/cron/monthly-digest`; drafts bilingual English + Kannada/Hindi check-ins staged as `PENDING_APPROVAL` in `agent_approvals` and `parent_communications`.
     - **Smart Substitution & Timetable Automation Agent** (`substitution_agent.py`): Triggers when faculty toggles On Leave or Admin runs conflict checks; finds free, qualified, same-department colleagues within `max_daily_periods` and stages an approval plan.
     - **Academic Sync & Deadline Nudger Agent** (`academic_sync_agent.py`): Triggers on new assignment posting or `/api/v1/cron/deadline-sweep`; syncs `events`, initializes `submissions`, recalculates `enrollments.completion_pct`, and nudges students when `< 50%` complete within 48h.
   - **Passwordless Parent Magic-Link API (`/api/v1/parent-ack/{token}`):** Parents never hold login credentials; they acknowledge updates and submit notes/callback requests via secure tokenized links.

3. **Frontend Layer (`/frontend/`):**
   - Unified RBAC Login (`/login`) with **1-Click Demo Login** buttons for Student, Faculty, and Admin.
   - **Student Portal (`/student`):** Fixed `w-1/4` left sidebar with Digital e-ID badge, top search/notification/live-class bar, Welcome + "Up Next" countdown card, 3 core course progress cards, interactive course notes/assignments with live submission tracking, color-coded monthly/weekly Calendar, personalized Timetable highlighting active faculty substitutions, plus Grades & Attendance views.
   - **Faculty Portal (`/faculty`):** Assigned class blocks, 1-click "Mark Absent / On Leave Today" toggle, student roster drill-down with attendance marking, inline `+ Log Behavior / Activity Note` (`POSITIVE`, `NEUTRAL`, `CONCERN`), `Post Note / Assignment` modal, inline grading, and faculty AI intervention draft review.
   - **Admin Control Center (`/admin`):** Central HITL Approval Queue with filter tabs (`All Pending`, `Intervention & Parent Alerts`, `Monthly Parent Digests`, `Smart Substitutions`), explainable AI reasoning traces, confidence scores, editable bilingual drafts, `Approve & Send` / `Reject` actions generating live `/parent-ack?token=...` links, plus full CRUD over Students, Faculty, Courses, Master Timetable, College Events, and Audit Logs.
   - **Passwordless Parent Route (`/parent-ack?token=...`):** Bilingual mobile-ready acknowledgment & callback request view requiring zero authentication.

---

## 2. Environment Variables & Setup Steps

### Option A: Zero-Config Local Demo (Recommended for Quick Hackathon Run)
No external database or API keys required! Both SQLite persistence and deterministic bilingual AI fallback run automatically.

#### 1. Start the FastAPI Backend
```powershell
cd backend
copy .env.example .env
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
```
- Health check: `http://localhost:8000/health`
- Swagger API Docs: `http://localhost:8000/docs`

#### 2. Start the Next.js Frontend
```powershell
cd frontend
copy .env.example .env.local
npm install
npm run dev
```
- Open `http://localhost:3000` (routes automatically to `/login`).

### Option B: Live Gemini API + Supabase PostgreSQL
1. In your Supabase project SQL Editor, run [`database/schema.sql`](database/schema.sql) followed by [`database/seed.sql`](database/seed.sql).
2. Populate `backend/.env`:
   - `GEMINI_API_KEY=<your-google-ai-studio-key>`
   - `SUPABASE_URL=https://<project>.supabase.co`
   - `SUPABASE_ANON_KEY=<anon-key>`
   - `SUPABASE_SERVICE_ROLE_KEY=<service-role-key>`
   - `DATABASE_URL=postgresql://...`
3. Populate `frontend/.env.local`:
   - `NEXT_PUBLIC_API_URL=http://localhost:8000`
   - `NEXT_PUBLIC_SUPABASE_URL=https://<project>.supabase.co`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon-key>`

---

## 3. Running Automated Backend Verification Tests
```powershell
cd backend
.\.venv\Scripts\python.exe -m pytest -v tests/test_api_and_agents.py
```

---

## 4. 3-Minute Hackathon Demo Checklist

1. **Unified RBAC Login (`/login`):**
   - Click **Enter Student** (`Aarav Kulkarni`, `4AL23CS001`, Kannada parent preference).
   - Observe the fixed `1/4` Digital e-ID sidebar, **"Up Next"** countdown card, 3 core course cards (`BCS501`, `BCS502` showing borderline attendance, `BCS503`), color-coded Calendar, and Friday Timetable.
   - Click **Sign Out** and log into **Faculty Portal** (`Dr. Vikramaditya Nair`).
2. **Faculty Actions & Autonomous Agent Triggers (`/faculty`):**
   - Open `BCS502` class drill-down; inspect Aarav Kulkarni's `HIGH` AI risk badge (`70%` attendance).
   - Click **+ Log Behavior / Activity Note** (`CONCERN`) or **Post Note / Assignment** (due in `24` hours) -> notice instant Academic Sync & Intervention Agent triggers.
   - Click **Mark Absent / On Leave Today** -> **Smart Substitution Agent** detects Period 2 & Period 5 `BCS502` on Friday and stages a conflict-free substitution plan assigning `Prof. Sneha Deshmukh`.
3. **Admin HITL Approval & Timetable Mutation (`/admin`):**
   - Sign in with **Enter Admin** (`Dr. Kavitha Rao`).
   - Review the **HITL Approval Queue**: inspect explainable AI reasoning traces, edit the bilingual **English + Kannada** draft for Aarav Kulkarni, and click **Approve & Send**.
   - Switch to **Smart Substitutions** tab and click **Approve & Send** -> automatically updates Friday timetable and notifies students!
   - Click **Run Monthly Digest Agent** and **Run 48h Deadline Sweep** to see live multi-agent orchestration.
4. **Passwordless Parent Magic Link (`/parent-ack`):**
   - Click **Open Passwordless Parent Magic Link** on the approved card (or visit `/parent-ack?token=demo-ack-token-aarav`).
   - Toggle between **Kannada (ಕನ್ನಡ)** and **English**, check **Request a phone callback**, type a parent note, and click **Acknowledge Receipt** without logging in.
   - Return to **Admin -> Parent & Audit Ledger** to verify `ACKNOWLEDGED` status + timestamp + audit log, and check **Student -> Timetable** to verify the live faculty substitution highlight!
