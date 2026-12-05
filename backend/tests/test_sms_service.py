from __future__ import annotations

import asyncio
import json
import logging

import httpx
from fastapi.testclient import TestClient

from app.config import get_settings
from app.db.repository import CampusRepository
import app.db.repository as repo_module
from app.main import app
from app.services.messaging import ParentSMSService, sanitize_sms_text
from app.services.monthly_digest import MONTHLY_REPORTS_STORE, SMS_DISPATCH_LOGS


def test_env_loads_fast2sms_and_dry_run():
    settings = get_settings()
    service = ParentSMSService()

    assert service.is_configured is True
    assert service.api_key == settings.fast2sms_api_key
    assert service.dry_run is True
    assert service.is_live is False


def test_sanitize_sms_text_removes_http_and_https():
    assert sanitize_sms_text("Report: https://anvora.app/ack?t=1") == "Report: anvora.app/ack?t=1"
    assert sanitize_sms_text("Local: http://localhost:3000/ack?t=1") == "Local: localhost:3000/ack?t=1"

    service = ParentSMSService(api_key="test-key", dry_run=True)
    text = service.build_sms_text(
        parent_name="Suresh Kulkarni",
        student_name="Aarav Kulkarni",
        usn="4AL23CS001",
        month_label="December 2026",
        attendance_pct=72.5,
        overall_grade="B",
        report_url="https://anvora.alvas.edu.in/parent-ack?token=rpt-123",
    )
    assert "https://" not in text
    assert "http://" not in text
    assert "anvora.alvas.edu.in/parent-ack?token=rpt-123" in text


def test_dry_run_logs_payload_and_never_calls_bulkv2(monkeypatch, caplog):
    async def fail_if_called(*args, **kwargs):
        raise AssertionError("httpx.AsyncClient.post must NOT be called in SMS_DRY_RUN mode")

    monkeypatch.setattr(httpx.AsyncClient, "post", fail_if_called)
    monkeypatch.setenv("FAST2SMS_API_KEY", "super-secret-test-key")
    monkeypatch.setenv("SMS_DRY_RUN", "true")

    service = ParentSMSService()
    assert service.is_configured is True
    assert service.dry_run is True
    assert service.is_live is False

    with caplog.at_level(logging.INFO, logger="app.services.messaging"):
        receipt = asyncio.run(
            service.send_monthly_report_sms(
                parent_name="Suresh Kulkarni",
                parent_phone="+91-94480-77101",
                student_name="Aarav Kulkarni",
                usn="4AL23CS001",
                month_label="December 2026",
                attendance_pct=72.5,
                overall_grade="B",
                report_url="https://anvora.alvas.edu.in/parent-ack?token=rpt-abc",
            )
        )

    assert receipt["status"] == "SIMULATED_DELIVERED"
    assert receipt["provider"] == "fast2sms_dry_run"
    assert receipt["dry_run"] is True
    assert receipt["api_key_loaded"] is True
    assert receipt["to"] == "+919448077101"
    assert receipt["recipient_number"] == "9448077101"
    assert receipt["request_id"].startswith("DRYRUN-SMS-")

    payload = receipt["payload"]
    assert payload["route"] == "q"
    assert payload["numbers"] == "9448077101"
    assert payload["flash"] == 0
    assert "https://" not in payload["message"]
    assert "anvora.alvas.edu.in/parent-ack?token=rpt-abc" in payload["message"]

    logged = "\n".join(rec.getMessage() for rec in caplog.records)
    assert json.dumps(payload, ensure_ascii=False) in logged
    assert "super-secret-test-key" not in logged


def test_monthly_dispatch_endpoint_respects_dry_run(tmp_path, monkeypatch, caplog):
    async def fail_if_called(*args, **kwargs):
        raise AssertionError("httpx.AsyncClient.post must NOT be called during dry-run dispatch")

    monkeypatch.setattr(httpx.AsyncClient, "post", fail_if_called)
    monkeypatch.setenv("SMS_DRY_RUN", "true")

    db_file = str(tmp_path / "test_sms_dispatch.db")
    test_repo = CampusRepository(db_path=db_file)
    test_repo.ensure_initialized()
    repo_module._repo_instance = test_repo
    MONTHLY_REPORTS_STORE.clear()
    SMS_DISPATCH_LOGS.clear()

    try:
        with caplog.at_level(logging.INFO, logger="app.services.messaging"):
            with TestClient(app) as tc:
                assert tc.post("/api/admin/monthly-reports/dispatch").status_code == 401
                assert tc.get("/api/admin/monthly-reports/logs").status_code == 401

                st_token = tc.post("/api/v1/auth/demo-login", json={"role": "STUDENT"}).json()["access_token"]
                assert (
                    tc.post(
                        "/api/admin/monthly-reports/dispatch",
                        headers={"Authorization": f"Bearer {st_token}"},
                    ).status_code
                    == 403
                )

                admin_token = tc.post("/api/v1/auth/demo-login", json={"role": "ADMIN"}).json()["access_token"]
                admin_headers = {"Authorization": f"Bearer {admin_token}"}

                res = tc.post("/api/admin/monthly-reports/dispatch", headers=admin_headers)
                assert res.status_code == 200
                body = res.json()
                assert body["total_students"] == 6
                for item in body["dispatches"]:
                    receipt = item["sms_receipt"]
                    assert receipt["status"] == "SIMULATED_DELIVERED"
                    assert receipt["dry_run"] is True
                    assert receipt["payload"]["route"] == "q"
                    assert "https://" not in receipt["payload"]["message"]
                    assert "http://" not in receipt["payload"]["message"]
                    assert "Academic Report for None" not in receipt["payload"]["message"]

                logs_res = tc.get("/api/admin/monthly-reports/logs", headers=admin_headers)
                assert logs_res.status_code == 200
                assert len(logs_res.json()["logs"]) == 6

                first_token = body["dispatches"][0]["token"]
                rpt_res = tc.get(f"/api/parent/report/{first_token}")
                assert rpt_res.status_code == 200
                assert rpt_res.json()["acknowledged"] is False

                ack_res = tc.post(
                    f"/api/parent/report/{first_token}",
                    json={"parent_feedback_note": "Reviewed report", "callback_requested": True},
                )
                assert ack_res.status_code == 200
                assert ack_res.json()["status"] == "ACKNOWLEDGED"
                assert ack_res.json()["callback_requested"] is True
    finally:
        repo_module._repo_instance = None
        MONTHLY_REPORTS_STORE.clear()
        SMS_DISPATCH_LOGS.clear()


def test_check_wallet_calls_only_wallet_endpoint(monkeypatch):
    calls: list[tuple[str, dict]] = []

    class DummyResponse:
        status_code = 200

        def json(self):
            return {"return": True, "wallet": "50.0000", "sms_count": 200}

    async def fake_post(self, url, **kwargs):
        calls.append((url, kwargs))
        return DummyResponse()

    monkeypatch.setattr(httpx.AsyncClient, "post", fake_post)
    service = ParentSMSService(api_key="test-wallet-key", dry_run=True)
    result = asyncio.run(service.check_wallet())

    assert result["return"] is True
    assert result["wallet"] == "50.0000"
    assert len(calls) == 1
    assert calls[0][0] == "https://www.fast2sms.com/dev/wallet"
    assert calls[0][1]["headers"] == {"authorization": "test-wallet-key"}
