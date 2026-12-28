export interface CalculationInput {
  periodEnd: string;
  rates: { effectiveFrom: string; dailyRate: number }[];
  logs: { workDate: string; dayFraction: number; lateMinutes: number; otMinutes: number; paidLeave?: boolean }[];
  holidays: { date: string; multiplier: number }[];
  items: { type: "allowance" | "deduction"; amount: number }[];
  lateExempt: boolean;
  premiumExempt: boolean;
  otMultiplier: number;
  holidayOtMultiplier: number;
  hoursPerDay: number;
}

// toPrecision drops binary noise first, e.g. 257.72499999999997 would otherwise round down.
export const roundMoney = (value: number) => Math.round(Number((value * 100).toPrecision(12))) / 100;

const rateOn = (rates: CalculationInput["rates"], date: string) =>
  rates
    .filter((rate) => rate.effectiveFrom <= date)
    .sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom))[0]?.dailyRate;

export function splitPay(pay: { netPay: number; otPay: number; allowances: number }) {
  const allowancePay = roundMoney(pay.allowances + pay.otPay);
  return { salaryPay: roundMoney(pay.netPay - allowancePay), allowancePay };
}

export function calculatePay(input: CalculationInput) {
  let days = 0;
  let leaveDays = 0;
  let absences = 0;
  let lateMinutes = 0;
  let otMinutes = 0;
  let basic = 0;
  let leave = 0;
  let late = 0;
  let overtime = 0;
  let holiday = 0;

  for (const log of input.logs) {
    const rate = rateOn(input.rates, log.workDate);
    if (rate === undefined) throw new Error(`No daily rate in effect on ${log.workDate}`);
    if (log.paidLeave) {
      leaveDays += log.dayFraction;
      leave += log.dayFraction * rate;
      continue;
    }
    const hourly = rate / input.hoursPerDay;
    // An absent day is simply unpaid; it is never deducted a second time.
    days += log.dayFraction;
    if (log.dayFraction === 0) absences += 1;
    lateMinutes += log.lateMinutes;
    otMinutes += log.otMinutes;
    basic += log.dayFraction * rate;
    const lateCost = (hourly * log.lateMinutes) / 60;
    if (!input.lateExempt) late += lateCost;
    if (input.premiumExempt) continue;
    const special = input.holidays.find((entry) => entry.date === log.workDate);
    // Holiday overtime earns the holiday rate plus the holiday OT premium (e.g. 2 × 1.3 = 2.6).
    const otRate = special ? special.multiplier * input.holidayOtMultiplier : input.otMultiplier;
    overtime += (hourly * otRate * log.otMinutes) / 60;
    // The premium covers hours actually worked, so lateness reduces it even for late-exempt staff.
    if (special) holiday += Math.max(0, log.dayFraction * rate - lateCost) * (special.multiplier - 1);
  }

  const sum = (type: "allowance" | "deduction") =>
    input.items.filter((item) => item.type === type).reduce((total, item) => total + item.amount, 0);
  const allowances = sum("allowance");
  const deductions = sum("deduction");

  // Lines are rounded for display; payouts are rounded once from unrounded amounts.
  const salaryPay = roundMoney(basic + leave - late + holiday - deductions);
  const allowancePay = roundMoney(allowances + overtime);
  return {
    dailyRate: rateOn(input.rates, input.periodEnd) ?? 0,
    days: Number(days.toFixed(6)),
    leaveDays: Number(leaveDays.toFixed(6)),
    absences,
    lateMinutes,
    otMinutes: input.premiumExempt ? 0 : otMinutes,
    basicPay: roundMoney(basic),
    leavePay: roundMoney(leave),
    lateDeduction: roundMoney(late),
    otPay: roundMoney(overtime),
    holidayPay: roundMoney(holiday),
    allowances: roundMoney(allowances),
    deductions: roundMoney(deductions),
    netPay: roundMoney(salaryPay + allowancePay),
    salaryPay,
    allowancePay,
  };
}
