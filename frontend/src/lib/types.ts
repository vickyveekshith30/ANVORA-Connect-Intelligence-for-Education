export type UserRole = "STUDENT" | "FACULTY" | "ADMIN";
export type LanguageCode = "en" | "kn" | "hi";
export type RiskLevel = "LOW" | "MEDIUM" | "MODERATE" | "HIGH" | "CRITICAL";

export interface AuthUser {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  preferred_language: LanguageCode;
  avatar_url?: string | null;
  phone?: string | null;
  student_id?: string | null;
  faculty_id?: string | null;
  usn?: string | null;
  employee_id?: string | null;
  department?: string | null;
  semester?: number | null;
  section?: string | null;
}

export interface AuthLoginResponse {
  access_token: string;
  token_type: string;
  user: AuthUser;
  role: UserRole;
  user_id: string;
  student_id?: string | null;
  usn?: string | null;
  full_name: string;
  redirect_to: string;
}

export interface AssignmentSummary {
  id: string;
  title: string;
  due_date: string;
  max_marks: number;
  submission_status: "NOT_STARTED" | "IN_PROGRESS" | "SUBMITTED" | "GRADED";
  score?: number | null;
}

export interface StudentCourseCard {
  id: string;
  code: string;
  title: string;
  department: string;
  semester: number;
  section: string;
  credits: number;
  description: string;
  color_theme: string;
  completion_pct: number;
  internal_score: number;
  attendance_pct: number;
  enrollment_status: string;
  faculty_name: string;
  faculty_designation: string;
  current_assignment?: AssignmentSummary | null;
}

export interface CalendarEvent {
  id: string;
  title: string;
  description: string;
  event_type: "ASSIGNMENT_DEADLINE" | "COURSE_SESSION" | "LIVE_CLASS" | "EXAM" | "COLLEGE_EVENT";
  course_id?: string | null;
  course_code?: string | null;
  course_title?: string | null;
  start_time: string;
  end_time: string;
  location: string;
  is_live: boolean;
}

export interface TimetableSlot {
  id: string;
  course_id: string;
  course_code: string;
  course_title: string;
  color_theme?: string;
  faculty_id: string;
  faculty_name: string;
  substitute_faculty_id?: string | null;
  substitute_faculty_name?: string | null;
  day_of_week: string;
  period_number: number;
  start_time: string;
  end_time: string;
  room: string;
  semester: number;
  section: string;
  is_substituted: boolean;
  substitution_date?: string | null;
  faculty_on_leave?: boolean;
}

export interface StudentNotification {
  id: string;
  user_id: string;
  title: string;
  message: string;
  category: string;
  link_url?: string | null;
  is_read: boolean;
  created_at: string;
}

export interface StudentDashboardPayload {
  student: {
    id: string;
    user_id: string;
    usn: string;
    dob: string;
    department: string;
    semester: number;
    section: string;
    full_name: string;
    email: string;
    preferred_language: LanguageCode;
    gpa: number;
    risk_level: RiskLevel;
    parent_name: string;
    parent_phone: string;
    parent_email: string;
  };
  courses: StudentCourseCard[];
  up_next?: CalendarEvent | null;
  active_live_class?: CalendarEvent | null;
  summary: {
    pending_deadlines_week: number;
    upcoming_live_classes: number;
    unread_notifications: number;
    overall_attendance_pct: number;
  };
  today_day: string;
  today_timetable: TimetableSlot[];
  upcoming_events: CalendarEvent[];
}

export interface CourseMaterial {
  id: string;
  course_id: string;
  title: string;
  material_type: "NOTE" | "ACTIVITY" | "VIDEO" | "SLIDES";
  content_summary: string;
  file_url?: string | null;
  module_name: string;
  posted_by_name?: string;
  created_at: string;
}

export interface CourseAssignmentDetail {
  id: string;
  course_id: string;
  title: string;
  description: string;
  due_date: string;
  max_marks: number;
  submission_id?: string | null;
  submission_status: "NOT_STARTED" | "IN_PROGRESS" | "SUBMITTED" | "GRADED";
  score?: number | null;
  submitted_at?: string | null;
  feedback?: string | null;
  submission_url?: string | null;
}

export interface StudentCourseDetail extends StudentCourseCard {
  materials: CourseMaterial[];
  assignments: CourseAssignmentDetail[];
}

export interface AgentApprovalItem {
  id: string;
  agent_type: "INTERVENTION_AGENT" | "SUBSTITUTION_AGENT" | "DEADLINE_AGENT";
  category: "INTERVENTION_ALERT" | "MONTHLY_DIGEST" | "SMART_SUBSTITUTION" | "DEADLINE_ALERT";
  title: string;
  target_role: UserRole;
  student_id?: string | null;
  student_name?: string | null;
  student_usn?: string | null;
  parent_name?: string | null;
  parent_phone?: string | null;
  faculty_id?: string | null;
  faculty_name?: string | null;
  course_id?: string | null;
  course_code?: string | null;
  course_title?: string | null;
  reasoning_trace: string[];
  confidence_score: number;
  payload: Record<string, unknown>;
  draft_message_en: string;
  draft_message_local: string;
  target_language: LanguageCode;
  status: "PENDING_APPROVAL" | "APPROVED" | "REJECTED" | "EXECUTED";
  reviewed_by?: string | null;
  reviewed_at?: string | null;
  review_note?: string | null;
  ack_token?: string | null;
  comm_status?: string | null;
  acknowledged_at?: string | null;
  parent_feedback_note?: string | null;
  audit_log: Array<{ timestamp: string; event: string; note?: string }>;
  created_at: string;
}

export interface ParentAckCard {
  id: string;
  student_name: string;
  usn: string;
  department: string;
  semester: number;
  section: string;
  parent_name: string;
  communication_type: string;
  channel: string;
  language: LanguageCode;
  message_en: string;
  message_local: string;
  status: "STAGED" | "SENT" | "ACKNOWLEDGED" | "FAILED";
  sent_at?: string | null;
  acknowledged_at?: string | null;
  parent_feedback_note?: string | null;
  callback_requested: boolean;
}

export interface MonthlySmsReport {
  token: string;
  report_url: string;
  month_label: string;
  generated_at: string;
  student: {
    id?: string | null;
    name: string;
    usn: string;
    department?: string;
    semester: number | string;
    section?: string;
    preferred_language?: LanguageCode;
  };
  parent: {
    name: string;
    phone: string;
  };
  metrics: {
    overall_attendance_pct: number;
    overall_grade: string;
    risk_level: string;
  };
  performance_remarks: string;
  acknowledged: boolean;
  acknowledged_at?: string | null;
  parent_feedback_note?: string | null;
  callback_requested?: boolean;
}

export interface SmsDispatchLogItem {
  token?: string;
  month?: string;
  student_usn: string;
  student_name: string;
  parent_name?: string;
  parent_phone: string;
  attendance_pct?: number;
  overall_grade?: string;
  report_url: string;
  acknowledged?: boolean;
  dispatched_at?: string;
  sms_receipt: {
    status: string;
    provider?: string;
    dry_run?: boolean;
    message?: string;
    request_id?: string;
    error?: string;
  };
}
