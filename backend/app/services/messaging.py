import json
import logging
import os
import re
from datetime import datetime, timezone
from uuid import uuid4
import httpx

import app.config  # noqa: F401 - ensures backend/.env is loaded into os.environ

logger = logging.getLogger(__name__)

_URL_SCHEME_RE = re.compile(r"https?://", re.IGNORECASE)


def _parse_env_bool(value: str | None, default: bool = False) -> bool:
    if value is None or not value.strip():
        return default
    return value.strip().lower() in {"1", "true", "yes", "on"}


def sanitize_sms_text(message: str) -> str:
    """Strips http:// and https:// schemes so Fast2SMS Quick SMS (route='q') accepts URLs."""
    return _URL_SCHEME_RE.sub("", message or "").strip()


def normalize_indian_10_digit(phone: str) -> str:
    """Extracts a clean 10-digit Indian mobile number for Fast2SMS."""
    digits = re.sub(r"\D", "", phone or "")
    if len(digits) == 12 and digits.startswith("91"):
        return digits[2:]
    if len(digits) == 11 and digits.startswith("0"):
        return digits[1:]
    return digits if len(digits) == 10 else ""


class ParentSMSService:
    def __init__(
        self,
        api_key: str | None = None,
        dry_run: bool | None = None,
    ) -> None:
        self.api_key = (
            os.getenv("FAST2SMS_API_KEY", "") if api_key is None else api_key
        ).strip()
        self.dry_run = (
            _parse_env_bool(os.getenv("SMS_DRY_RUN"), default=False)
            if dry_run is None
            else bool(dry_run)
        )
        self.api_url = "https://www.fast2sms.com/dev/bulkV2"
        self.wallet_url = "https://www.fast2sms.com/dev/wallet"

    @property
    def is_configured(self) -> bool:
        return bool(self.api_key)

    @property
    def is_live(self) -> bool:
        return bool(self.api_key) and not self.dry_run

    def build_sms_text(
        self,
        parent_name: str,
        student_name: str,
        usn: str,
        month_label: str,
        attendance_pct: float,
        overall_grade: str,
        report_url: str,
    ) -> str:
        raw_text = (
            f"Dear {parent_name}, {month_label} Academic Report for "
            f"{student_name} ({usn}): Attendance {attendance_pct:.1f}%, "
            f"Grade {overall_grade}. Full report: {report_url}"
        )
        return sanitize_sms_text(raw_text)

    async def check_wallet(self) -> dict:
        """Calls only the zero-cost Fast2SMS wallet endpoint (POST /dev/wallet)."""
        if not self.api_key:
            return {
                "return": False,
                "error": "FAST2SMS_API_KEY is not configured",
            }
        headers = {
            "authorization": self.api_key,
        }
        async with httpx.AsyncClient(timeout=15.0) as client:
            resp = await client.post(self.wallet_url, headers=headers)
            data = resp.json()
            if resp.status_code >= 400 and "return" not in data:
                data["return"] = False
            return data

    async def send_monthly_report_sms(
        self,
        parent_name: str,
        parent_phone: str,
        student_name: str,
        usn: str,
        month_label: str,
        attendance_pct: float,
        overall_grade: str,
        report_url: str,
    ) -> dict:
        mobile_10 = normalize_indian_10_digit(parent_phone)
        if not mobile_10:
            return {"channel": "sms", "status": "SKIPPED_INVALID_PHONE", "student_usn": usn}

        sms_text = sanitize_sms_text(
            self.build_sms_text(
                parent_name=parent_name,
                student_name=student_name,
                usn=usn,
                month_label=month_label,
                attendance_pct=attendance_pct,
                overall_grade=overall_grade,
                report_url=report_url,
            )
        )
        timestamp = datetime.now(timezone.utc).isoformat()
        payload = {
            "route": "q",
            "message": sms_text,
            "flash": 0,
            "numbers": mobile_10,
        }

        if self.dry_run or not self.api_key:
            mode = "dry_run" if self.dry_run else "no_api_key"
            logger.info(
                "Fast2SMS %s simulated delivery (api_key_loaded=%s) payload=%s",
                mode,
                self.is_configured,
                json.dumps(payload, ensure_ascii=False),
            )
            return {
                "channel": "sms",
                "provider": "fast2sms_dry_run" if self.dry_run else "fast2sms_simulated",
                "status": "SIMULATED_DELIVERED",
                "dry_run": self.dry_run,
                "api_key_loaded": self.is_configured,
                "to": f"+91{mobile_10}",
                "recipient_number": mobile_10,
                "request_id": f"{'DRYRUN' if self.dry_run else 'SIM'}-SMS-{uuid4().hex[:8]}",
                "sent_at": timestamp,
                "message": sms_text,
                "payload": payload,
            }

        headers = {
            "authorization": self.api_key,
            "Content-Type": "application/json",
        }

        async with httpx.AsyncClient(timeout=15.0) as client:
            resp = await client.post(self.api_url, json=payload, headers=headers)
            data = resp.json()

            if resp.status_code >= 400 or not data.get("return"):
                return {
                    "channel": "sms",
                    "provider": "fast2sms",
                    "status": "FAILED",
                    "to": f"+91{mobile_10}",
                    "error": data.get("message", str(data)),
                    "sent_at": timestamp,
                }

            return {
                "channel": "sms",
                "provider": "fast2sms",
                "status": "SENT_VIA_SMS",
                "to": f"+91{mobile_10}",
                "request_id": data.get("request_id"),
                "sent_at": timestamp,
                "message": sms_text,
            }
