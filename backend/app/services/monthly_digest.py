import os
from datetime import datetime
from uuid import uuid4
from app.services.messaging import ParentSMSService

MONTHLY_REPORTS_STORE: dict[str, dict] = {}
SMS_DISPATCH_LOGS: list[dict] = []


def build_student_monthly_report(student: dict, month_label: str) -> dict:
    courses = student.get("courses", [])
    if courses:
        avg_attendance = sum(c.get("attendance_pct", 0) for c in courses) / len(courses)
        avg_marks = sum(c.get("marks_pct", 75) for c in courses) / len(courses)
    else:
        raw_attendance = student.get("attendance_pct")
        if raw_attendance is None:
            raw_attendance = student.get("avg_attendance_pct")
        avg_attendance = float(raw_attendance or 0.0)
        gpa = student.get("gpa")
        avg_marks = float(gpa) * 10 if gpa else 75.0

    if avg_marks >= 85:
        overall_grade = "A+"
    elif avg_marks >= 75:
        overall_grade = "A"
    elif avg_marks >= 60:
        overall_grade = "B"
    else:
        overall_grade = "C"

    token = f"rpt-{student.get('usn', 'stu').lower()}-{uuid4().hex[:8]}"
    base_url = os.getenv("FRONTEND_BASE_URL", "http://localhost:3000").rstrip("/")
    report_url = f"{base_url}/parent-ack?token={token}"
    student_name = student.get("name") or student.get("full_name") or "Student"

    report = {
        "token": token,
        "report_url": report_url,
        "month_label": month_label,
        "generated_at": datetime.now().isoformat(),
        "student": {
            "id": student.get("id"),
            "name": student_name,
            "usn": student.get("usn"),
            "semester": student.get("semester", "5th Sem CSE"),
        },
        "parent": {
            "name": student.get("parent_name", "Parent/Guardian"),
            "phone": student.get("parent_phone", "9876543210"),
        },
        "metrics": {
            "overall_attendance_pct": round(avg_attendance, 1),
            "overall_grade": overall_grade,
            "risk_level": "HIGH" if avg_attendance < 75 else "LOW",
        },
        "subject_breakdown": courses,
        "performance_remarks": (
            "Attendance is below 75%; parent-faculty mentoring advised."
            if avg_attendance < 75
            else "Consistent attendance and steady internal assessment performance."
        ),
        "acknowledged": False,
    }
    MONTHLY_REPORTS_STORE[token] = report
    return report


async def dispatch_monthly_sms_reports(students: list[dict]) -> dict:
    sms_service = ParentSMSService()
    month_label = datetime.now().strftime("%B %Y")
    dispatches = []

    for student in students:
        report = build_student_monthly_report(student, month_label)
        receipt = await sms_service.send_monthly_report_sms(
            parent_name=report["parent"]["name"],
            parent_phone=report["parent"]["phone"],
            student_name=report["student"]["name"],
            usn=report["student"]["usn"],
            month_label=month_label,
            attendance_pct=report["metrics"]["overall_attendance_pct"],
            overall_grade=report["metrics"]["overall_grade"],
            report_url=report["report_url"],
        )
        record = {
            "student_usn": report["student"]["usn"],
            "student_name": report["student"]["name"],
            "parent_phone": report["parent"]["phone"],
            "report_url": report["report_url"],
            "sms_receipt": receipt,
        }
        SMS_DISPATCH_LOGS.append(record)
        dispatches.append(record)

    return {
        "month": month_label,
        "total_students": len(dispatches),
        "dispatches": dispatches,
    }