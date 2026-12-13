// The figures of the two fictional sample payslips, for when the AI or Wi-Fi fails on stage.
import { emptyAmounts, type Extracted } from "./payslip-fields";

function sample(monthsAgo: number, figures: Partial<Extracted["amounts"]>, gross: number, printed: number, [worked, leaveUsed, leaveLeft]: [number, number, number]): Extracted {
  const date = new Date();
  date.setDate(1);
  date.setMonth(date.getMonth() - monthsAgo);
  const month = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
  return {
    employee_code: "1024",
    name: "Nguyen Thi Linh",
    month,
    pay_date: `${month}-25`,
    overtime_hours: null,
    printed_net_pay: printed,
    amounts: { ...emptyAmounts(), ...figures },
    totals: {
      printed_taxable_total: gross, printed_nontaxable_total: 0, printed_gross_total: gross,
      printed_deductions_total: gross - printed, printed_adjustment_total: 0,
    },
    attendance: { days_worked: worked, days_absent: 0, paid_leave_used: leaveUsed, paid_leave_left: leaveLeft },
    unmapped: [],
  };
}

const shared = { base_pay: 195000, qualification_allowance: 5000, health_insurance: 11916, pension: 21960, resident_tax: 8500, child_support: 276 };

export function samplePayslips(): Extracted[] {
  return [
    sample(1, { ...shared, overtime_pay: 50000, employment_insurance: 1250, income_tax: 4860, other: 38900 }, 250000, 162338, [22, 0, 9]),
    sample(0, { ...shared, overtime_pay: 27500, employment_insurance: 1137, income_tax: 4060, other: 41200 }, 227500, 138451, [18, 1, 8]),
  ];
}
