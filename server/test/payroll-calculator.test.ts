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
  otMultiplier: 1,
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
    holidays: [{ date: "2026-12-11", multiplier: 1.3 }],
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
  assert.deepEqual([pay.basicPay, pay.holidayPay, pay.lateDeduction, pay.netPay], [310, 310, 0, 669.5]);
});
