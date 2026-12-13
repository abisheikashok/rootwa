// ── tables ──
export type Employer = {
  id: string;
  name: string;
  sector: "manufacturing" | "care";
  region: string | null;
  plan: "managed" | "software";
};
export type Team = { id: string; employer_id: string; name: string };
export type Worker = {
  id: string;
  employer_id: string;
  team_id: string | null;
  display_name: string;
  language: "en" | "vi" | "id" | "ne" | "ja";
  nationality: string | null;
  visa_type: string;
  visa_expiry_date: string | null;
  renewal_started: boolean;
  start_date: string | null;
  hourly_rate: number;
  employee_code: string | null;
};
export type Payslip = {
  id: string;
  worker_id: string;
  month: string;
  base_pay: number;
  overtime_hours: number | null; // null when the payslip does not show hours
  overtime_pay: number;
  health_insurance: number;
  pension: number;
  employment_insurance: number;
  income_tax: number;
  resident_tax: number;
  dorm_rent: number;
  utilities: number;
  meals: number;
  other: number;
  position_allowance: number;
  qualification_allowance: number;
  housing_allowance: number;
  family_allowance: number;
  commute_allowance: number;
  travel_reimbursement: number;
  child_support: number;
  savings: number;
  union_fee: number;
  year_end_refund: number;
  year_end_collection: number;
  other_adjustment: number;
  days_worked: number | null;
  days_absent: number | null;
  paid_leave_used: number | null;
  paid_leave_left: number | null;
  pay_date: string | null;
  printed_net_pay: number | null;
  printed_taxable_total: number | null;
  printed_nontaxable_total: number | null;
  printed_gross_total: number | null;
  printed_deductions_total: number | null;
  printed_adjustment_total: number | null;
  net_pay: number;
};
export type PayslipQuestion = {
  id: string;
  payslip_id: string;
  worker_id: string;
  line_key: string;
  text: string | null;
  status: "open" | "answered";
  created_at: string;
};
export type Action = {
  id: string;
  worker_id: string;
  issue_type: "pay" | "hours" | "housing" | "supervisor" | "missed" | "visa";
  suggested_text: string | null;
  note: string | null;
  done_by: string | null;
  done_at: string;
  helped: boolean | null;
};
export type Notification = {
  id: string;
  worker_id: string;
  kind: string;
  payload: Record<string, unknown>;
  read: boolean;
  created_at: string;
};
export type SupportRecord = {
  id: string;
  worker_id: string;
  period: string;
  created_by: string | null;
  created_at: string;
};

// ── views ──
export type ManagerAnswer = {
  id: string;
  worker_id: string;
  employer_id: string;
  topic: string;
  score: number;
  comment: string | null;
  created_at: string;
};
export type StaffAnswer = ManagerAnswer & { visibility: string };
export type CheckinActivity = { worker_id: string; last_checkin_at: string | null; checkins: number };

// ── RPC results ──
export type TeamTrendRow = { group_name: string; topic: string; avg_score: number; workers: number };
