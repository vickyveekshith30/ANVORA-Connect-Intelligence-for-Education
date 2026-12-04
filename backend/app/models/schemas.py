from __future__ import annotations

from typing import Any, Literal, Optional
from pydantic import BaseModel, Field


UserRole = Literal["STUDENT", "FACULTY", "ADMIN"]
LanguageCode = Literal["en", "kn", "hi"]
RiskLevel = Literal["LOW", "MEDIUM", "MODERATE", "HIGH", "CRITICAL"]
MaterialType = Literal["NOTE", "ACTIVITY", "VIDEO", "SLIDES"]
SubmissionStatus = Literal["NOT_STARTED", "IN_PROGRESS", "SUBMITTED", "GRADED"]
AttendanceStatus = Literal["PRESENT", "ABSENT", "LATE"]
EventType = Literal[
    "ASSIGNMENT_DEADLINE",
    "COURSE_SESSION",
    "LIVE_CLASS",
    "EXAM",
    "COLLEGE_EVENT",
]
BehaviorSentiment = Literal["POSITIVE", "NEUTRAL", "CONCERN"]
ApprovalCategory = Literal[
    "INTERVENTION_ALERT",
    "MONTHLY_DIGEST",
    "SMART_SUBSTITUTION",
    "DEADLINE_ALERT",
]
ApprovalStatus = Literal["PENDING_APPROVAL", "APPROVED", "REJECTED", "EXECUTED"]


class LoginRequest(BaseModel):
    identifier: Optional[str] = None
    email: Optional[str] = None
    password: str = "demo1234"


class DemoLoginRequest(BaseModel):
    role: UserRole
    user_id: Optional[str] = None
    usn: Optional[str] = None


class UserPublic(BaseModel):
    id: str
    email: str
    full_name: str
    role: UserRole
    preferred_language: LanguageCode
    avatar_url: Optional[str] = None
    phone: Optional[str] = None
    student_id: Optional[str] = None
    faculty_id: Optional[str] = None
    usn: Optional[str] = None
    employee_id: Optional[str] = None
    department: Optional[str] = None
    semester: Optional[int] = None
    section: Optional[str] = None


class AuthResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserPublic
    role: UserRole
    user_id: str
    student_id: Optional[str] = None
    usn: Optional[str] = None
    full_name: str
    redirect_to: str


class SubmissionRequest(BaseModel):
    submission_url: Optional[str] = None
    notes: Optional[str] = None


class MarkAttendanceItem(BaseModel):
    student_id: str
    status: AttendanceStatus
    remarks: Optional[str] = None


class BulkAttendanceRequest(BaseModel):
    course_id: str
    date: str
    period_number: int = 1
    records: list[MarkAttendanceItem]


class BehaviorLogRequest(BaseModel):
    student_id: str
    course_id: Optional[str] = None
    sentiment: BehaviorSentiment
    category: str = "Classroom Engagement"
    note: str


class PostMaterialRequest(BaseModel):
    title: str
    material_type: MaterialType = "NOTE"
    content_summary: str
    file_url: Optional[str] = None
    module_name: str = "Module 4"


class PostAssignmentRequest(BaseModel):
    title: str
    description: str
    due_date: str
    max_marks: float = 50.0


class GradeSubmissionRequest(BaseModel):
    score: float
    feedback: Optional[str] = None


class LeaveStatusRequest(BaseModel):
    is_on_leave: bool
    leave_date: Optional[str] = None
    day_of_week: Optional[str] = None


class ApprovalDecisionRequest(BaseModel):
    draft_message_en: Optional[str] = None
    draft_message_local: Optional[str] = None
    review_note: Optional[str] = None
    substitution_overrides: Optional[list[dict[str, Any]]] = None


class CreateStudentRequest(BaseModel):
    full_name: str
    email: str
    usn: str
    dob: str
    department: str = "Computer Science & Engineering"
    semester: int = 5
    section: str = "A"
    preferred_language: LanguageCode = "en"
    parent_name: str
    parent_phone: str
    parent_email: str


class CreateFacultyRequest(BaseModel):
    full_name: str
    email: str
    employee_id: str
    department: str = "Computer Science & Engineering"
    designation: str = "Assistant Professor"
    preferred_language: LanguageCode = "en"
    max_daily_periods: int = 4
    subjects_qualified: list[str] = Field(default_factory=list)


class CreateCourseRequest(BaseModel):
    code: str
    title: str
    department: str = "Computer Science & Engineering"
    semester: int = 5
    section: str = "A"
    faculty_id: str
    credits: int = 4
    description: str = ""
    color_theme: str = "indigo"


class UpsertTimetableRequest(BaseModel):
    course_id: str
    faculty_id: str
    day_of_week: str
    period_number: int
    start_time: str
    end_time: str
    room: str
    semester: int = 5
    section: str = "A"


class CreateEventRequest(BaseModel):
    title: str
    description: str = ""
    event_type: EventType
    course_id: Optional[str] = None
    start_time: str
    end_time: str
    location: str = "Campus"
    is_live: bool = False


class ParentAckSubmitRequest(BaseModel):
    parent_feedback_note: Optional[str] = None
    callback_requested: bool = False


class WebhookEventRequest(BaseModel):
    event_name: str
    payload: dict[str, Any] = Field(default_factory=dict)


class AgentRunRequest(BaseModel):
    student_id: Optional[str] = None
    faculty_id: Optional[str] = None
    course_id: Optional[str] = None
    day_of_week: Optional[str] = None
    trigger_reason: str = "MANUAL_TRIGGER"
