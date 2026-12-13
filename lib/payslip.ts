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
  monthLabel: string;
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

  const monthLabel = new Date(cur.month).toLocaleDateString("en", { year: "numeric", month: "long" });

  return { monthLabel, netPay: cur.net_pay, showChangedBanner, netPayDiff, netPayPct, lines, overtimeMismatch };
}

export function formatYen(n: number): string {
  const sign = n < 0 ? "−" : n > 0 ? "+" : "";
  return `${sign}¥${Math.abs(n).toLocaleString("ja-JP")}`;
}
export function formatYenAbs(n: number): string {
  return `¥${n.toLocaleString("ja-JP")}`;
}
