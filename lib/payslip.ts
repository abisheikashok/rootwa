import { OVERTIME_PREMIUM, PAY_CHANGE_ALERT } from "./config";
import { PAY_FIELDS, type AmountKey } from "./payslip-fields";
import type { Payslip } from "./types";

export type PayslipLineKey = AmountKey | "net_pay";

export const PAYSLIP_LINE_KEYS: PayslipLineKey[] = [...PAY_FIELDS.map((f) => f.key), "net_pay"];

// Shown even when zero. Other items appear only if this month or last month has an amount.
const ALWAYS_SHOWN: PayslipLineKey[] = [
  "base_pay", "overtime_pay", "health_insurance", "pension", "employment_insurance",
  "income_tax", "resident_tax", "dorm_rent", "utilities", "meals", "other", "net_pay",
];

export type PayslipLine = {
  key: PayslipLineKey;
  amount: number;
  prevAmount: number;
  diff: number; // this - last (0 if no last)
  changed: boolean; // |diff| / |last_amount| > 10% (skip if last is 0)
  overtimeHours?: number;
};

export type PayslipExplained = {
  netPay: number;
  showChangedBanner: boolean;
  netPayDiff: number;
  netPayPct: number;
  lines: PayslipLine[];
  overtimeMismatch: boolean;
};

const lineAmount = (p: Payslip, k: PayslipLineKey): number => p[k] ?? 0;

export function explainPayslip(opts: { current: Payslip; previous?: Payslip | null; hourlyRate: number }): PayslipExplained {
  const { current: cur, previous: prev, hourlyRate } = opts;
  const showChangedBanner = !!prev && prev.net_pay > 0 && (prev.net_pay - cur.net_pay) / prev.net_pay > PAY_CHANGE_ALERT;
  const netPayDiff = prev ? cur.net_pay - prev.net_pay : 0;
  const netPayPct = prev && prev.net_pay ? ((cur.net_pay - prev.net_pay) / prev.net_pay) * 100 : 0;

  const keys = PAYSLIP_LINE_KEYS.filter(
    (k) => ALWAYS_SHOWN.includes(k) || lineAmount(cur, k) !== 0 || (!!prev && lineAmount(prev, k) !== 0),
  );
  const lines: PayslipLine[] = keys.map((k) => {
    const amount = lineAmount(cur, k);
    const prevAmount = prev ? lineAmount(prev, k) : 0;
    const diff = prev ? amount - prevAmount : 0;
    const changed = !!prev && prevAmount !== 0 && Math.abs(diff) / Math.abs(prevAmount) > PAY_CHANGE_ALERT;
    const overtimeHours = k === "overtime_pay" && cur.overtime_hours !== null ? Number(cur.overtime_hours) : undefined;
    return { key: k, amount, prevAmount, diff, changed, overtimeHours };
  });

  // Without the hours, the overtime amount cannot be checked.
  const overtimeMismatch =
    cur.overtime_hours !== null &&
    Math.abs(cur.overtime_pay - Number(cur.overtime_hours) * hourlyRate * OVERTIME_PREMIUM) > 500;

  return { netPay: cur.net_pay, showChangedBanner, netPayDiff, netPayPct, lines, overtimeMismatch };
}

/** "2026-12-01" as a month name in the reader's language. */
export function formatMonth(month: string, locale: string): string {
  // UTC, so the 1st of a month never shows as the month before
  return new Date(month).toLocaleDateString(locale, { year: "numeric", month: "long", timeZone: "UTC" });
}

/** True when `earlier` is the calendar month right before `later`. */
export function isMonthBefore(earlier: string, later: string): boolean {
  const index = (month: string) => Number(month.slice(0, 4)) * 12 + Number(month.slice(5, 7));
  return index(later) - index(earlier) === 1;
}

export function formatYen(n: number): string {
  const sign = n < 0 ? "−" : n > 0 ? "+" : "";
  return `${sign}¥${Math.abs(n).toLocaleString("ja-JP")}`;
}
export function formatYenAbs(n: number): string {
  return `¥${n.toLocaleString("ja-JP")}`;
}
