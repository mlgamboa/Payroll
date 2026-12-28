import assert from "node:assert/strict";
import test from "node:test";
import { calculatePay, type CalculationInput } from "../src/services/payroll-calculator.service.js";

const workedDays = (count: number, lateMinutes = 0, otMinutes = 0) =>
  Array.from({ length: count }, (_, index) => ({
    workDate: `2026-12-${String(index + 11).padStart(2, "0")}`,
    dayFraction: 1,
    lateMinutes: index === 0 ? lateMinutes : 0,
    otMinutes: index === 0 ? otMinutes : 0,
  }));

const input = (changes: Partial<CalculationInput>): CalculationInput => ({
  periodEnd: "2026-12-25",
  rates: [{ effectiveFrom: "2026-01-01", dailyRate: 620 }],
  logs: workedDays(12, 161, 240),
  holidays: [],
  items: [],
  lateExempt: false,
  premiumExempt: false,
  otMultiplier: 1,
  holidayOtMultiplier: 1.3,
  hoursPerDay: 8,
  ...changes,
});

test("matches a workbook row with late minutes and overtime", () => {
  const pay = calculatePay(input({}));
  assert.deepEqual(
    [pay.basicPay, pay.lateDeduction, pay.otPay, pay.netPay],
    [7440, 207.96, 310, 7542.04],
  );
});

test("does not deduct an absent day twice", () => {
  const absent = { workDate: "2026-12-24", dayFraction: 0, lateMinutes: 0, otMinutes: 0 };
  const pay = calculatePay(input({ logs: [...workedDays(12), absent] }));
  assert.deepEqual([pay.days, pay.absences, pay.netPay], [12, 1, 7440]);
});

test("matches the register's separate salary and allowance including overtime once", () => {
  const pay = calculatePay(input({
    rates: [{ effectiveFrom: "2026-01-01", dailyRate: 610 }],
    logs: workedDays(13, 381, 180),
    holidays: [{ date: "2026-12-12", multiplier: 1.3 }],
    otMultiplier: 1.25,
    items: [{ type: "deduction", amount: 300 }, { type: "allowance", amount: 1860 }],
  }));
  assert.deepEqual([pay.salaryPay, pay.otPay, pay.allowancePay, pay.netPay], [7328.81, 285.94, 2145.94, 9474.75]);
});

test("applies a rate change from its effective date", () => {
  const rates = [
    { effectiveFrom: "2026-01-01", dailyRate: 500 },
    { effectiveFrom: "2026-12-13", dailyRate: 580 },
  ];
  assert.equal(calculatePay(input({ rates, logs: workedDays(4) })).netPay, 2160);
  assert.throws(() => calculatePay(input({ rates: [], logs: workedDays(1) })), /No daily rate/);
});

test("handles holidays, half days, items and late exemption", () => {
  const logs = [{ workDate: "2026-12-25", dayFraction: 0.5, lateMinutes: 30, otMinutes: 0 }];
  const pay = calculatePay(input({
    logs,
    lateExempt: true,
    holidays: [{ date: "2026-12-25", multiplier: 2 }],
    items: [{ type: "allowance", amount: 100 }, { type: "deduction", amount: 50.5 }],
  }));
  // A late-exempt employee is not deducted, but the premium still covers only hours worked.
  assert.deepEqual([pay.basicPay, pay.holidayPay, pay.lateDeduction, pay.netPay], [310, 271.25, 0, 630.75]);
});

// Fixtures from the QA handover (rate 610, special day x1.3 and regular holiday x2).
const special = "2026-12-11";
const regular = "2026-12-12";
const holidays = [{ date: special, multiplier: 1.3 }, { date: regular, multiplier: 2 }];
const day = (workDate: string, changes: Partial<CalculationInput["logs"][number]> = {}) =>
  ({ workDate, dayFraction: 1, lateMinutes: 0, otMinutes: 0, ...changes });
const at610 = (changes: Partial<CalculationInput>) => calculatePay(input({
  rates: [{ effectiveFrom: "2026-01-01", dailyRate: 610 }], otMultiplier: 1.25, holidays, ...changes,
}));

test("pays holiday overtime at the holiday rate plus 30%", () => {
  const pay = at610({ logs: [day(special, { otMinutes: 120 }), day(regular, { otMinutes: 120 })] });
  assert.equal(pay.otPay, 654.23);
  assert.equal(at610({ logs: [day("2026-12-14", { otMinutes: 180 })] }).otPay, 285.94);
});

test("pays the holiday premium only for hours worked", () => {
  const pay = at610({ logs: [day(regular, { lateMinutes: 30 })] });
  assert.deepEqual([pay.holidayPay, pay.lateDeduction], [571.88, 38.13]);
  assert.equal(at610({ lateExempt: true, logs: [day(regular, { lateMinutes: 30 })] }).holidayPay, 571.88);
});

test("rounds only the payout, not each line", () => {
  const pay = at610({ logs: [day(special, { dayFraction: 0.5 }), day("2026-12-14", { dayFraction: 58 / 8, lateMinutes: 18 })] });
  assert.equal(pay.salaryPay, 4796.13);
});

test("matches the handover regression cases", () => {
  const ordinary = (count: number, lateMinutes = 0, otMinutes = 0) =>
    Array.from({ length: count }, (_, index) => day(`2026-11-${index + 11}`, index ? {} : { lateMinutes, otMinutes }));
  const caseB = at610({
    rates: [{ effectiveFrom: "2026-01-01", dailyRate: 695 }],
    logs: [...ordinary(10, 20, 60), day(special), day(regular)],
    items: [{ type: "deduction", amount: 300 }],
  });
  assert.deepEqual([caseB.salaryPay, caseB.otPay], [8914.54, 108.59]);
  const caseD = at610({ logs: [...ordinary(10), day(special), day("2026-12-13", { dayFraction: 0 }), day("2026-12-14", { dayFraction: 0 })] });
  assert.deepEqual([caseD.salaryPay, caseD.absences], [6893, 2]);
  const caseF = at610({
    premiumExempt: true, lateExempt: true,
    rates: [{ effectiveFrom: "2026-01-01", dailyRate: 692.3077 }],
    logs: [...ordinary(12), day(special), day(regular)],
  });
  assert.deepEqual([caseF.salaryPay, caseF.holidayPay], [9692.31, 0]);
});

test("pays paid leave as its own line without late, overtime or premium", () => {
  const logs = [
    ...Array.from({ length: 9 }, (_, index) => day(`2026-11-${index + 11}`, { lateMinutes: index ? 0 : 130 })),
    day(special), day(regular, { lateMinutes: 30 }),
    day("2026-12-13", { dayFraction: 0 }),
    day("2026-12-14", { paidLeave: true, lateMinutes: 15, otMinutes: 60 }),
  ];
  const pay = at610({ logs });
  assert.deepEqual([pay.leaveDays, pay.leavePay, pay.days, pay.absences, pay.otMinutes], [1, 610, 11, 1, 0]);
  assert.equal(pay.salaryPay, 7871.54);
  assert.equal(at610({ logs: [day(regular, { paidLeave: true })] }).holidayPay, 0);
});

test("excludes premium-exempt employees from holiday premium and overtime", () => {
  const pay = at610({ premiumExempt: true, logs: [day(special), day(regular, { otMinutes: 60 })] });
  assert.deepEqual([pay.basicPay, pay.holidayPay, pay.otPay, pay.netPay], [1220, 0, 0, 1220]);
});
