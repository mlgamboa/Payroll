export interface CalculationInput {
  periodEnd: string;
  rates: { effectiveFrom: string; dailyRate: number }[];
  logs: { workDate: string; dayFraction: number; lateMinutes: number; otMinutes: number }[];
  holidays: { date: string; multiplier: number }[];
  items: { type: "allowance" | "deduction"; amount: number }[];
  lateExempt: boolean;
  otMultiplier: number;
  hoursPerDay: number;
}

export const roundMoney = (value: number) => Math.round((value + Number.EPSILON) * 100) / 100;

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
  let absences = 0;
  let lateMinutes = 0;
  let otMinutes = 0;
  let basic = 0;
  let late = 0;
  let overtime = 0;
  let holiday = 0;

  for (const log of input.logs) {
    const rate = rateOn(input.rates, log.workDate);
    if (rate === undefined) throw new Error(`No daily rate in effect on ${log.workDate}`);
    const hourly = rate / input.hoursPerDay;
    // An absent day is simply unpaid; it is never deducted a second time.
    days += log.dayFraction;
    if (log.dayFraction === 0) absences += 1;
    lateMinutes += log.lateMinutes;
    otMinutes += log.otMinutes;
    basic += log.dayFraction * rate;
    if (!input.lateExempt) late += (hourly * log.lateMinutes) / 60;
    overtime += (hourly * input.otMultiplier * log.otMinutes) / 60;
    const special = input.holidays.find((entry) => entry.date === log.workDate);
    if (special) holiday += log.dayFraction * rate * (special.multiplier - 1);
  }

  const total = (type: "allowance" | "deduction") =>
    roundMoney(input.items.filter((item) => item.type === type).reduce((sum, item) => sum + item.amount, 0));

  const breakdown = {
    dailyRate: rateOn(input.rates, input.periodEnd) ?? 0,
    days: Number(days.toFixed(6)),
    absences,
    lateMinutes,
    otMinutes,
    basicPay: roundMoney(basic),
    lateDeduction: roundMoney(late),
    otPay: roundMoney(overtime),
    holidayPay: roundMoney(holiday),
    allowances: total("allowance"),
    deductions: total("deduction"),
  };
  const netPay = roundMoney(
    breakdown.basicPay - breakdown.lateDeduction + breakdown.otPay + breakdown.holidayPay +
      breakdown.allowances - breakdown.deductions,
  );
  return { ...breakdown, netPay, ...splitPay({ ...breakdown, netPay }) };
}
