import { OVERTIME_PREMIUM, PAY_CHANGE_ALERT, MISSED_CHECKIN_DAYS } from "./config";

export type Issue = "pay" | "hours" | "housing" | "supervisor" | "missed" | "visa";
type Answer = { topic: Issue; score: number; created_at: string; comment?: string | null };
type Payslip = { overtime_hours: number; overtime_pay: number; net_pay: number };
type Action = { issue_type: Issue; done_at: string };
export type Signal = {
  key: "score" | "dropped" | "netPay" | "otMismatch" | "otUp" | "missed" | "visa" | "questions";
  vars: Record<string, string>;
};

export const ACTION_TEXT: Record<Issue, string> = {
  pay: "Sit down for 10 minutes and walk through this month’s payslip together.",
  housing: "Visit the dorm this week and fix the item raised.",
  supervisor: "Have a short one-to-one with a bilingual colleague or support staff.",
  hours: "Review next month’s shift plan with the worker.",
  missed: "Ask support staff to check in personally.",
  visa: "Start the renewal paperwork with the support staff member.",
};

export function scoreWorker(p: {
  answers: Answer[];
  thisMonth?: Payslip;
  lastMonth?: Payslip;
  hourlyRate: number;
  lastCheckinAt?: string;
  visaExpiry?: string;
  renewalStarted: boolean;
  actions: Action[];
  openQuestions?: number;
}) {
  const sixWeeksAgo = Date.now() - 42 * 864e5;
  const doneAfter = (issue: Issue, at: string) =>
    p.actions.some((a) => a.issue_type === issue && new Date(a.done_at) > new Date(at));
  const pts: Record<string, number> = {};
  const reasons: string[] = [];
  // `signals` carries the same reasons as data, so screens can show them in Japanese or English.
  const signals: Signal[] = [];
  const add = (issue: Issue, n: number, why: string, key: Signal["key"], vars: Signal["vars"] = {}) => {
    pts[issue] = (pts[issue] ?? 0) + n;
    reasons.push(why);
    signals.push({ key, vars });
  };

  const byTopic: Record<string, Answer[]> = {};
  p.answers
    .filter((a) => +new Date(a.created_at) > sixWeeksAgo)
    .sort((a, b) => +new Date(b.created_at) - +new Date(a.created_at))
    .forEach((a) => (byTopic[a.topic] ??= []).push(a));
  for (const [topic, list] of Object.entries(byTopic)) {
    const [latest, prev] = list;
    if (doneAfter(topic as Issue, latest.created_at)) continue;
    if (latest.score <= 2) add(topic as Issue, 3, `${topic} ${latest.score}/5`, "score", { topic, score: String(latest.score) });
    if (prev && prev.score - latest.score >= 2)
      add(topic as Issue, 2, `${topic} dropped ${prev.score}→${latest.score}`, "dropped", { topic, from: String(prev.score), to: String(latest.score) });
  }

  const t = p.thisMonth, l = p.lastMonth;
  if (t && l && (l.net_pay - t.net_pay) / l.net_pay > PAY_CHANGE_ALERT) {
    const pct = (((l.net_pay - t.net_pay) / l.net_pay) * 100).toFixed(1);
    add("pay", 2, `Net pay −${pct}%`, "netPay", { pct });
  }
  if (t && Math.abs(t.overtime_pay - t.overtime_hours * p.hourlyRate * OVERTIME_PREMIUM) > 500)
    add("pay", 2, "Overtime pay differs from expected", "otMismatch");
  if (t && l && l.overtime_hours > 0 && (t.overtime_hours - l.overtime_hours) / l.overtime_hours > 0.3) {
    const pct = String(Math.round(((t.overtime_hours - l.overtime_hours) / l.overtime_hours) * 100));
    add("hours", 1, `Overtime up ${pct}%`, "otUp", { pct });
  }

  if (!p.lastCheckinAt || Date.now() - +new Date(p.lastCheckinAt) > MISSED_CHECKIN_DAYS * 864e5)
    add("missed", 2, "No check-in for 4+ weeks", "missed");
  if (p.visaExpiry && !p.renewalStarted) {
    const days = Math.ceil((+new Date(p.visaExpiry) - Date.now()) / 864e5);
    if (days <= 60) add("visa", 2, `Visa ends in ${days} days`, "visa", { days: String(days) });
  }
  if (p.openQuestions)
    add("pay", Math.min(p.openQuestions, 3), `${p.openQuestions} payslip question(s)`, "questions", { count: String(p.openQuestions) });

  const points = Object.values(pts).reduce((s, n) => s + n, 0);
  const issue = (Object.entries(pts).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null) as Issue | null;
  const level = points >= 6 ? "High" : points >= 3 ? "Medium" : "Low";
  return { points, level, reasons, signals, issue, action: issue ? ACTION_TEXT[issue] : null };
}
