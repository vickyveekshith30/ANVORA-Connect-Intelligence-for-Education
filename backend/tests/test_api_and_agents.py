from __future__ import annotations

import os
from datetime import datetime, timedelta, timezone

import pytest
from fastapi.testclient import TestClient

from app.db.repository import CampusRepository
import app.db.repository as repo_module
from app.main import app


@pytest.fixture()
def client(tmp_path):
    db_file = str(tmp_path / "test_campus.db")
    test_repo = CampusRepository(db_path=db_file)
    test_repo.ensure_initialized()
    repo_module._repo_instance = test_repo
    with TestClient(app) as tc:
        yield tc
    repo_module._repo_instance = None


def _demo_token(client: TestClient, role: str, user_id: str | None = None) -> str:
    payload = {"role": role}
    if user_id:
        payload["user_id"] = user_id
    res = client.post("/api/v1/auth/demo-login", json=payload)
    assert res.status_code == 200, res.text
    return res.json()["access_token"]


def test_rbac_isolation_and_auth(client: TestClient):
    # Student login
    st_token = _demo_token(client, "STUDENT")
    st_headers = {"Authorization": f"Bearer {st_token}"}

    # Student can access student dashboard
    dash = client.get("/api/v1/student/dashboard", headers=st_headers)
    assert dash.status_code == 200
    data = dash.json()
    assert data["student"]["full_name"] == "Aarav Kulkarni"
    assert len(data["courses"]) == 3

    # Student CANNOT access admin overview, faculty dashboard, or agent approvals
    assert client.get("/api/v1/admin/overview", headers=st_headers).status_code == 403
    assert client.get("/api/v1/faculty/dashboard", headers=st_headers).status_code == 403
    assert client.get("/api/v1/approvals", headers=st_headers).status_code == 403


def test_student_submission_updates_completion_pct(client: TestClient):
    st_token = _demo_token(client, "STUDENT")
    st_headers = {"Authorization": f"Bearer {st_token}"}

    courses_res = client.get("/api/v1/student/courses", headers=st_headers)
    assert courses_res.status_code == 200
    bcs502 = next(c for c in courses_res.json()["courses"] if c["code"] == "BCS502")
    pending_assign = next(a for a in bcs502["assignments"] if a["submission_status"] == "NOT_STARTED")

    sub_res = client.post(
        f"/api/v1/student/assignments/{pending_assign['id']}/submit",
        headers=st_headers,
        json={"notes": "Completed Wireshark cwnd plot"},
    )
    assert sub_res.status_code == 200
    assert sub_res.json()["status"] == "SUBMITTED"
    assert sub_res.json()["enrollment_metrics"]["completion_pct"] > bcs502["completion_pct"]


def test_faculty_leave_triggers_substitution_and_admin_approval_mutates_timetable(client: TestClient):
    fac_token = _demo_token(client, "FACULTY")
    fac_headers = {"Authorization": f"Bearer {fac_token}"}
    adm_token = _demo_token(client, "ADMIN")
    adm_headers = {"Authorization": f"Bearer {adm_token}"}
    st_token = _demo_token(client, "STUDENT")
    st_headers = {"Authorization": f"Bearer {st_token}"}

    # Dr. Vikramaditya Nair marks leave on FRIDAY -> Smart Substitution Agent stages approval
    leave_res = client.post(
        "/api/v1/faculty/leave-status",
        headers=fac_headers,
        json={"is_on_leave": True, "day_of_week": "FRIDAY"},
    )
    assert leave_res.status_code == 200
    plans = leave_res.json()["substitution_agent"]["plans"]
    assert len(plans) == 1
    approval = plans[0]["staged_approval"]
    assert approval is not None
    assert approval["category"] == "SMART_SUBSTITUTION"
    assert approval["status"] == "PENDING_APPROVAL"
    assert len(approval["payload"]["substitutions"]) == 2

    # Admin approves the substitution plan -> mutates Friday timetable
    app_res = client.post(
        f"/api/v1/approvals/{approval['id']}/approve",
        headers=adm_headers,
        json={"review_note": "Approved Friday substitution"},
    )
    assert app_res.status_code == 200
    assert len(app_res.json()["executed_actions"]["applied_substitutions"]) == 2

    # Verify student's Friday timetable shows active substitution
    tt_res = client.get("/api/v1/student/timetable?day_of_week=FRIDAY", headers=st_headers)
    assert tt_res.status_code == 200
    bcs502_slots = [s for s in tt_res.json()["slots"] if s["course_code"] == "BCS502"]
    assert len(bcs502_slots) == 2
    assert all(s["is_substituted"] is True for s in bcs502_slots)
    assert all(s["substitute_faculty_name"] for s in bcs502_slots)


def test_faculty_post_assignment_syncs_student_calendar_and_deadline_sweep(client: TestClient):
    fac_token = _demo_token(client, "FACULTY")
    fac_headers = {"Authorization": f"Bearer {fac_token}"}
    st_token = _demo_token(client, "STUDENT")
    st_headers = {"Authorization": f"Bearer {st_token}"}

    due_soon = (datetime.now(timezone.utc) + timedelta(hours=24)).isoformat()
    post_res = client.post(
        "/api/v1/faculty/courses/60000000-0000-0000-0000-000000000002/assignments",
        headers=fac_headers,
        json={
            "title": "BGP Routing Policy Lab",
            "description": "Configure autonomous system path selection.",
            "due_date": due_soon,
            "max_marks": 50,
        },
    )
    assert post_res.status_code == 200
    assert post_res.json()["enrolled_students_synced"] == 2
    assert post_res.json()["academic_sync_agent"]["deadline_sweep"]["flagged_below_50pct_count"] >= 1

    # Verify synced event appears in student calendar
    cal_res = client.get("/api/v1/student/calendar", headers=st_headers)
    assert cal_res.status_code == 200
    titles = [ev["title"] for ev in cal_res.json()["events"]]
    assert "BGP Routing Policy Lab Due" in titles


def test_hitl_intervention_approval_and_passwordless_parent_ack(client: TestClient):
    adm_token = _demo_token(client, "ADMIN")
    adm_headers = {"Authorization": f"Bearer {adm_token}"}

    # Trigger monthly digest cron
    digest_res = client.post("/api/v1/cron/monthly-digest", headers=adm_headers)
    assert digest_res.status_code == 200
    assert digest_res.json()["staged_digests"] == 2

    # Approve the pre-seeded Aarav Kulkarni Kannada intervention alert
    approve_res = client.post(
        "/api/v1/approvals/a0000000-0000-0000-0000-000000000001/approve",
        headers=adm_headers,
        json={"review_note": "Verified attendance & approved Kannada WhatsApp outreach"},
    )
    assert approve_res.status_code == 200
    magic_link = approve_res.json()["executed_actions"]["magic_link"]
    token = magic_link.split("token=")[-1]

    # Passwordless GET on /api/v1/parent-ack/{token} (no Auth headers!)
    ack_get = client.get(f"/api/v1/parent-ack/{token}")
    assert ack_get.status_code == 200
    assert ack_get.json()["student_name"] == "Aarav Kulkarni"
    assert ack_get.json()["language"] == "kn"

    # Passwordless POST on /api/v1/parent-ack/{token}
    ack_post = client.post(
        f"/api/v1/parent-ack/{token}",
        json={
            "parent_feedback_note": "Spoke with Aarav, requesting callback at 5 PM.",
            "callback_requested": True,
        },
    )
    assert ack_post.status_code == 200
    assert ack_post.json()["status"] == "ACKNOWLEDGED"
    assert ack_post.json()["callback_requested"] is True


def test_attendance_behavior_grade_triggers_and_admin_crud(client: TestClient):
    fac_token = _demo_token(client, "FACULTY")
    fac_headers = {"Authorization": f"Bearer {fac_token}"}
    adm_token = _demo_token(client, "ADMIN")
    adm_headers = {"Authorization": f"Bearer {adm_token}"}

    # 1. Faculty marks Aarav absent in BCS502 -> attendance < 75% triggers Intervention Agent
    att_res = client.post(
        "/api/v1/faculty/attendance",
        headers=fac_headers,
        json={
            "course_id": "60000000-0000-0000-0000-000000000002",
            "date": "2026-12-04",
            "period_number": 2,
            "records": [
                {"student_id": "40000000-0000-0000-0000-000000000001", "status": "ABSENT"},
                {"student_id": "40000000-0000-0000-0000-000000000002", "status": "PRESENT"},
            ],
        },
    )
    assert att_res.status_code == 200
    assert len(att_res.json()["triggered_interventions"]) >= 1

    # 2. Faculty logs CONCERN behavior note -> stages Faculty-assigned approval
    beh_res = client.post(
        "/api/v1/faculty/behavior",
        headers=fac_headers,
        json={
            "student_id": "40000000-0000-0000-0000-000000000001",
            "course_id": "60000000-0000-0000-0000-000000000002",
            "sentiment": "CONCERN",
            "category": "Lab Participation",
            "note": "Needs immediate mentoring before lab exam.",
        },
    )
    assert beh_res.status_code == 200
    assert beh_res.json()["intervention_agent"]["staged_approval"]["target_role"] == "FACULTY"

    # 3. Faculty grades submission with low score -> triggers GRADE_DROP intervention
    grade_res = client.post(
        "/api/v1/faculty/submissions/91000000-0000-0000-0000-000000000004/grade",
        headers=fac_headers,
        json={"score": 15.0, "feedback": "Incomplete trace analysis"},
    )
    assert grade_res.status_code == 200
    assert grade_res.json()["intervention_agent"]["staged_approval"] is not None

    # 4. Webhook event ingestion & Admin CRUD (enroll new student + create college event)
    hook_res = client.post(
        "/api/v1/webhooks/events",
        headers=adm_headers,
        json={"event_name": "DEADLINE_SWEEP", "payload": {"hours": 48}},
    )
    assert hook_res.status_code == 200

    new_st = client.post(
        "/api/v1/admin/students",
        headers=adm_headers,
        json={
            "full_name": "Rohan Shetty",
            "email": "rohan.shetty@alvas.edu.in",
            "usn": "4AL23CS042",
            "dob": "2005-09-10",
            "department": "Computer Science & Engineering",
            "semester": 5,
            "section": "A",
            "preferred_language": "hi",
            "parent_name": "Prakash Shetty",
            "parent_phone": "+91-94480-88123",
            "parent_email": "prakash.shetty@example.com",
        },
    )
    assert new_st.status_code == 200
    assert new_st.json()["student"]["usn"] == "4AL23CS042"
