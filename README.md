# ANVORA — Connect Intelligence for Education

> **Autonomous Academic Operations, Early Student Intervention, Smart Faculty Substitution, and Human-in-the-Loop Parent Outreach**

[![Next.js](https://img.shields.io/badge/Frontend-Next.js%2015%20%7C%20TypeScript-0B1024?style=flat-square)](frontend/package.json)
[![FastAPI](https://img.shields.io/badge/Backend-FastAPI%20%7C%20Python%203.12%2B-0891B2?style=flat-square)](backend/requirements.txt)
[![LangGraph](https://img.shields.io/badge/Agents-LangGraph%20%2B%20Gemini%20API-4B64BF?style=flat-square)](backend/app/agents/)
[![Fast2SMS](https://img.shields.io/badge/SMS-Fast2SMS%20Dry--Run%20Safe-059669?style=flat-square)](backend/app/services/messaging.py)

**ANVORA — Connect Intelligence for Education** is an agentic campus management and student-success platform built for academic institutions. It connects **Students**, **Faculty**, **Administrators**, and **Parents** through role-isolated portals, **three autonomous LangGraph workflows**, **Human-in-the-Loop (HITL)** governance, and **passwordless parent magic links** delivered via monthly SMS digests and intervention alerts.

---

## Table of Contents

- [Core Capabilities](#core-capabilities)
- [System Architecture](#system-architecture)
- [Autonomous Agents & HITL Governance](#autonomous-agents--hitl-governance)
- [Seeded Demo Cohort (CSE Sem 5A)](#seeded-demo-cohort-cse-sem-5a)
- [Portals & API Overview](#portals--api-overview)
- [Repository Structure](#repository-structure)
- [Getting Started (Local)](#getting-started-local)
- [Deployment (Vercel + Render)](#deployment-vercel--render)
- [Environment Configuration](#environment-configuration)
- [Testing & Verification](#testing--verification)
- [3-Minute Demo Walkthrough](#3-minute-demo-walkthrough)

---

## Core Capabilities

- **Unified Role-Based Portals (`/login`, `/student`, `/faculty`, `/admin`):** JWT + PBKDF2-HMAC-SHA256 authentication supporting case-insensitive Student USN or institutional email login, plus quick-fill demo presets.
- **3 Autonomous LangGraph Agents:** Multi-step `StateGraph` pipelines with `@tool` execution for early student intervention, conflict-free faculty substitution, and 48-hour assignment deadline nudging.
- **Human-in-the-Loop (HITL) Governance:** Every agent recommendation includes an explainable reasoning trace, confidence score, and editable bilingual draft (`English` + `Kannada`/`Hindi`) that requires explicit staff approval before mutating timetables or releasing parent outreach.
- **Passwordless Parent Magic Links (`/parent-ack`):** Parents require zero credentials or app downloads. Tokenized links support both HITL intervention/digest cards (`ack-*` / `demo-ack-token-*`) and monthly SMS report cards (`rpt-*`), enabling receipt acknowledgment, callback requests, and feedback notes.
- **Automated Monthly SMS Reports & Safe Dry-Run Mode:** `APScheduler` monthly cron (`09:00 IST` on the 1st of each month) and Admin manual dispatch integrate with Fast2SMS (`route="q"` with `http://`/`https://` URL sanitization), guarded by `SMS_DRY_RUN=true` for zero-cost local testing and `/dev/wallet` verification.
- **Zero-Config Local Persistence + Postgres/Supabase Schema:** Runs out-of-the-box with an auto-seeded SQLite database (`backend/data/campus_pulse.db`) mirroring the PostgreSQL/Supabase schema and Row-Level Security (RLS) policies in [`database/schema.sql`](database/schema.sql).

---

## System Architecture

```mermaid
flowchart LR
    subgraph Frontend["Next.js 15 Frontend (Vercel / Port 3000)"]
        Login["/login<br/>USN & Role Auth"]
        Student["/student<br/>Dashboard, Courses, Calendar"]
        Faculty["/faculty<br/>Attendance, Behavior, Leave"]
        Admin["/admin<br/>HITL Queue, CRUD, SMS Ledger"]
        Parent["/parent-ack?token=...<br/>Passwordless Magic Link"]
    end

    subgraph Backend["FastAPI + LangGraph Backend (Render / Port 8000)"]
        API["FastAPI Routers & RBAC"]
        Agents["3 LangGraph Agents<br/>Intervention • Substitution • Deadline"]
        LLM["Gemini API<br/>(with EN/KN/HI Fallback)"]
        SMS["ParentSMSService<br/>Fast2SMS + SMS_DRY_RUN"]
        Cron["APScheduler<br/>Monthly SMS Job"]
    end

    subgraph Data["Persistence & External Services"]
        SQLite["SQLite Runtime<br/>campus_pulse.db"]
        PG["Postgres / Supabase SQL<br/>schema.sql + RLS"]
        Fast2SMS["Fast2SMS API<br/>/dev/wallet & /dev/bulkV2"]
    end

    Login & Student & Faculty & Admin --> API
    Parent --> API
    API --> Agents --> LLM
    Agents --> SQLite
    API --> SQLite
    Cron --> SMS --> Fast2SMS
    SQLite -. mirrors .-> PG
```

---

## Autonomous Agents & HITL Governance

| Agent | Source | Trigger Events | Autonomous Actions | Governance / Output |
| :--- | :--- | :--- | :--- | :--- |
| **Early Intervention & Monthly Digest** | [`intervention_agent.py`](backend/app/agents/intervention_agent.py) | Attendance `< 75%`, `>= 3` consecutive absences, score `< 50%` or `>= 15%` drop, `CONCERN` behavior log, `/api/v1/cron/monthly-digest` | Gathers telemetry, scores risk (`LOW` / `MEDIUM` / `HIGH` / `CRITICAL`), drafts bilingual EN + KN/HI outreach | Stages `PENDING_APPROVAL` card in `agent_approvals` & `parent_communications` |
| **Smart Substitution & Timetable** | [`substitution_agent.py`](backend/app/agents/substitution_agent.py) | Faculty **On Leave** toggle or `/api/v1/admin/timetable/conflict-check` | Detects affected slots, filters out unavailable faculty, enforces `max_daily_periods`, ranks subject-qualified substitutes | Stages `SMART_SUBSTITUTION` plan; upon Admin approval, updates `timetable` & notifies students |
| **Academic Sync & 48h Deadline Nudger** | [`academic_sync_agent.py`](backend/app/agents/academic_sync_agent.py) | Faculty assignment creation (`sync_on_assignment_posted`) or `/api/v1/cron/deadline-sweep` | Syncs calendar events, scans assignments due within 48h with `< 50%` completion | Dispatches in-app `DEADLINE_NUDGE` notifications to pending students & stages `DEADLINE_ALERT` |

---

## Seeded Demo Cohort (CSE Sem 5A)

All demo accounts share the password **`demo1234`** (seeded automatically by [`seed_data.py`](backend/app/db/seed_data.py)):

| Role | Identifier (USN / Email) | Name | Language | Initial Risk / Notes |
| :--- | :--- | :--- | :--- | :--- |
| **Admin** | `admin@alvas.edu.in` | Dr. Kavitha Rao | `en` | Institutional Governance & HITL Queue |
| **Faculty** | `vikramaditya.nair@alvas.edu.in` | Dr. Vikramaditya Nair | `en` | `FAC-CSE-102` • Teaches `BCS502` |
| **Faculty** | `rajeshwari.hegde@alvas.edu.in` | Prof. Rajeshwari Hegde | `kn` | `FAC-CSE-101` • Teaches `BCS501` |
| **Faculty** | `sneha.deshmukh@alvas.edu.in` | Prof. Sneha Deshmukh | `hi` | `FAC-CSE-103` • Teaches `BCS503` |
| **Student** | `4AL23CS001` | Aarav Kulkarni | `kn` | `HIGH` risk • Pre-seeded intervention token `demo-ack-token-aarav` |
| **Student** | `4AL23CS014` | Diya Menon | `en` | `LOW` risk • Pre-seeded acknowledged token `demo-ack-token-diya` |
| **Student** | `4AL23CS028` | Rohan Shetty | `kn` | `CRITICAL` risk • Pre-seeded intervention token `demo-ack-token-rohan` |
| **Student** | `4AL23CS035` | Ananya Sharma | `hi` | `MODERATE` risk |
| **Student** | `4AL23CS042` | Karthik Kamath | `kn` | `LOW` risk |
| **Student** | `4AL23CS055` | Neha Verma | `hi` | `LOW` risk |

**Core Courses:** `BCS501` (Software Engineering & Project Management), `BCS502` (Computer Networks), and `BCS503` (Theory of Computation).

---

## Portals & API Overview

### Frontend Routes (`frontend/src/app/`)
- **`/login`** — Split institutional sign-in with Student USN quick-select chips, role autofill, and dark/light theme toggle.
- **`/student`** — Digital e-ID card (`/api/avatar`), "Up Next" class/deadline countdown, course progress cards, assignment submission, `StudentCalendar`, live-substituted timetable, grades & attendance, and notifications.
- **`/faculty`** — Assigned course blocks, 1-click On Leave toggle, class roster with AI risk badges, bulk attendance marking, behavior notes (`POSITIVE`/`NEUTRAL`/`CONCERN`), material & assignment posting, inline submission grading, and faculty HITL approvals.
- **`/admin`** — HITL Approval Queue (`All Pending`, `Intervention & Parent Alerts`, `Monthly Parent Digests`, `Smart Substitutions`, `History`), agent triggers, Student/Faculty/Course/Timetable/Event CRUD, **Monthly SMS Parent Reports** dispatch table, **Parent Communications Ledger**, and **System Audit Logs**.
- **`/parent-ack?token=...`** — Passwordless mobile-ready parent acknowledgment page handling both HITL communication tokens (`ack-*`, `demo-ack-token-*`) and monthly SMS report tokens (`rpt-*`).

### Key Backend Endpoints (`backend/app/`)
- **Auth:** `POST /api/v1/auth/login`, `POST /api/v1/auth/demo-login`, `GET /api/v1/auth/me`
- **Portals:** `/api/v1/student/*`, `/api/v1/faculty/*`, `/api/v1/admin/*`
- **Agents, HITL & Webhooks:** `GET /api/v1/approvals`, `POST /api/v1/approvals/{id}/approve`, `POST /api/v1/approvals/{id}/reject`, `POST /api/v1/agents/intervention/run`, `POST /api/v1/agents/substitution/run`, `POST /api/v1/cron/monthly-digest`, `POST /api/v1/cron/deadline-sweep`, `POST /api/v1/webhooks/events`
- **Monthly SMS Reports (Admin RBAC):** `POST /api/admin/monthly-reports/dispatch`, `GET /api/admin/monthly-reports/logs`
- **Passwordless Parent Magic Links (Public):** `GET`/`POST /api/v1/parent-ack/{token}`, `GET`/`POST /api/parent/report/{token}`

---

## Repository Structure

```text
├── render.yaml              # Render Blueprint for Python FastAPI backend
├── backend/
│   ├── app/
│   │   ├── agents/          # LangGraph workflows (intervention, substitution, academic_sync, tools)
│   │   ├── db/              # SQLite repository & CSE 5A seed_data
│   │   ├── models/          # Pydantic request/response schemas
│   │   ├── routers/         # auth, student, faculty, admin, agents_and_approvals, parent_ack
│   │   ├── services/        # auth, llm (Gemini + fallback), messaging (Fast2SMS), monthly_digest
│   │   ├── config.py        # Settings + .env loader
│   │   └── main.py          # FastAPI app, CORS, APScheduler, monthly SMS & report routes
│   ├── tests/               # test_api_and_agents.py & test_sms_service.py
│   ├── .env.example
│   └── requirements.txt
├── database/
│   ├── schema.sql           # PostgreSQL / Supabase 16-table schema + RLS policies
│   └── seed.sql             # SQL seed dataset
├── frontend/
│   ├── vercel.json          # Vercel Next.js configuration
│   ├── next.config.ts       # Local API proxy rewrites + Next.js config
│   ├── src/app/             # login, student, faculty, admin, parent-ack, api/avatar
│   ├── src/components/      # LoginView, RoleGuard, ThemeToggle, StudentCalendar, UI animations
│   ├── src/lib/             # api, auth, theme, types, supabase client helpers
│   ├── .env.example
│   └── package.json
└── README.md
```

---

## Getting Started (Local)

### Prerequisites
- **Python 3.11+** (tested on Python 3.14)
- **Node.js 18+** and `npm`

### 1. Start the Backend (`http://localhost:8000`)

```powershell
cd backend
copy .env.example .env
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
```

- Health Check: `http://localhost:8000/health`
- Swagger API Docs: `http://localhost:8000/docs`

### 2. Start the Frontend (`http://localhost:3000`)

```powershell
cd frontend
copy .env.example .env.local
npm install
npm run dev
```

Open `http://localhost:3000` (or your LAN URL, e.g. `http://<your-ip>:3000`) — local API calls proxy automatically through Next.js rewrites to `127.0.0.1:8000`.

---

## Deployment (Vercel + Render)

### 1. Deploy Backend on Render
- Using [`render.yaml`](render.yaml) (Blueprint) or creating a **Web Service**:
  - **Root Directory:** `backend`
  - **Build Command:** `pip install -r requirements.txt`
  - **Start Command:** `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
  - **Health Check Path:** `/health`
  - **Environment Variables:** `APP_ENV=production`, `JWT_SECRET` (generated), `SMS_DRY_RUN=true` (until ready for live SMS), `FRONTEND_URL` & `FRONTEND_BASE_URL` (your Vercel URL), plus optional `GEMINI_API_KEY` and `FAST2SMS_API_KEY`.

### 2. Deploy Frontend on Vercel
- Import the repository in Vercel with:
  - **Root Directory:** `frontend`
  - **Framework Preset:** Next.js (`frontend/vercel.json`)
  - **Environment Variable:** `NEXT_PUBLIC_API_URL=https://<your-render-service>.onrender.com`
- After Vercel deploys, set `FRONTEND_URL` and `FRONTEND_BASE_URL` on Render to your Vercel domain (e.g. `https://anvora.vercel.app`) so generated SMS magic links point to the live frontend.

---

## Environment Configuration

### Backend (`backend/.env`)

| Variable | Default | Purpose |
| :--- | :--- | :--- |
| `FRONTEND_URL` / `FRONTEND_BASE_URL` | `http://localhost:3000` | Allowed CORS origins and base URL for generated `/parent-ack?token=...` links |
| `JWT_SECRET` | Dev fallback secret | Signing secret for JWT session tokens |
| `GEMINI_API_KEY` | *(empty)* | Optional Google AI Studio key; omits cleanly to use deterministic EN/KN/HI templates |
| `GEMINI_MODEL` | `gemini-2.5-flash` | Gemini model used when `GEMINI_API_KEY` is configured |
| `FAST2SMS_API_KEY` | *(empty)* | Optional Fast2SMS API key (`authorization` header) |
| `SMS_DRY_RUN` | `true` | Keeps testing safe: logs exact `route="q"` payloads and simulates delivery without calling `/dev/bulkV2` or spending wallet credits |
| `LOCAL_SQLITE_PATH` | `./data/campus_pulse.db` | Local persistent SQLite database path |
| `SUPABASE_URL`, `DATABASE_URL` | *(empty)* | Reference configuration for PostgreSQL/Supabase schema (`database/schema.sql`) |

### Frontend (`frontend/.env.local`)

| Variable | Default | Purpose |
| :--- | :--- | :--- |
| `NEXT_PUBLIC_API_URL` | `http://localhost:8000` | Backend URL (`https://<render-app>.onrender.com` on Vercel; local dev routes through Next.js same-origin proxy) |
| `NEXT_PUBLIC_SUPABASE_URL` / `ANON_KEY` | *(empty)* | Optional Supabase client configuration |

---

## Testing & Verification

### Backend Automated Tests
```powershell
cd backend
.\.venv\Scripts\python.exe -m pytest -v
```

### Frontend Typecheck & Production Build
```powershell
cd frontend
npx tsc --noEmit
npm run build
```

---

## 3-Minute Demo Walkthrough

1. **Login (`/login`):** Select **Student Portal** (`4AL23CS001` — Aarav Kulkarni, password `demo1234`) to inspect the Digital e-ID card, Up Next countdown, course progress, Calendar, and Timetable.
2. **Faculty Triggers (`/faculty`):** Sign in as `vikramaditya.nair@alvas.edu.in`, inspect student risk badges in `BCS502`, log a `CONCERN` behavior note or post an urgent assignment, and toggle **Mark Absent / On Leave Today** to invoke the **Smart Substitution Agent**.
3. **Admin HITL & Monthly SMS (`/admin`):** Sign in as `admin@alvas.edu.in`:
   - Inspect AI reasoning traces and bilingual drafts in the **HITL Approval Queue**, then click **Approve & Send** to generate live magic links and apply timetable substitutions.
   - Click **Send Monthly SMS** (or **Dispatch SMS Reports Now** under **Parent & Audit Ledger**) to generate `rpt-*` monthly reports and inspect dry-run SMS receipts.
4. **Passwordless Parent Magic Link (`/parent-ack`):** Click **Open Report** from Monthly SMS Parent Reports (or visit `/parent-ack?token=demo-ack-token-aarav`), optionally check **Request a phone callback**, add a parent note, and click **Acknowledge Receipt** with no login required — then refresh **Admin -> Parent & Audit Ledger** to verify `ACKNOWLEDGED` status and audit log persistence.
