import { Op, type Transaction } from "sequelize";
import { Holiday, TimeLog } from "../../config/models/attendance.model.js";
import { Employee, EmployeeRate } from "../../config/models/employee.model.js";
import { CashAdvance, PayPeriod, Payslip, PayslipItem, Setting } from "../../config/models/payroll.model.js";
import { HttpError } from "../middleware/error.middleware.js";
import { calculatePay, roundMoney } from "./payroll-calculator.service.js";
import { withPayrollLock } from "./payroll-lock.service.js";

const amounts = [
  "dailyRate", "days", "basicPay", "lateDeduction", "otPay", "holidayPay", "allowances", "deductions", "netPay",
] as const;

export async function getSettings(transaction?: Transaction) {
  const rows = await Setting.findAll({ transaction });
  const value = (key: string) => Number(rows.find((row) => row.key === key)?.value);
  return { otMultiplier: value("ot_multiplier"), hoursPerDay: value("hours_per_day") };
}

export function saveSettings(data: { otMultiplier: number; hoursPerDay: number }) {
  return withPayrollLock(async (transaction) => {
    await Setting.update({ value: data.otMultiplier }, { where: { key: "ot_multiplier" }, transaction });
    await Setting.update({ value: data.hoursPerDay }, { where: { key: "hours_per_day" }, transaction });
    return data;
  });
}

export const listPeriods = () => PayPeriod.findAll({ order: [["startDate", "DESC"]] });

function cutoffEnd(startDate: string) {
  const [year, month, day] = startDate.split("-").map(Number);
  // 11th–25th of the same month, or 26th–10th of the next.
  const end = day === 11 ? Date.UTC(year, month - 1, 25) : Date.UTC(year, month, 10);
  return new Date(end).toISOString().slice(0, 10);
}

export const createPeriod = (startDate: string, payDate: string | null) =>
  PayPeriod.create({ startDate, endDate: cutoffEnd(startDate), payDate, finalizedBy: null, finalizedAt: null });

async function findPeriod(id: number, transaction?: Transaction) {
  const period = await PayPeriod.findByPk(id, { transaction });
  if (!period) throw new HttpError(404, "Cutoff not found");
  return period;
}

async function findDraft(id: number, transaction: Transaction) {
  const period = await findPeriod(id, transaction);
  if (period.status !== "draft") throw new HttpError(409, "This cutoff is already finalized");
  return period;
}

async function computeSlips(period: PayPeriod, transaction?: Transaction) {
  const range = { [Op.between]: [period.startDate, period.endDate] };
  // Sequential: a transaction has a single connection.
  const employees = await Employee.findAll({ order: [["lastName", "ASC"], ["firstName", "ASC"]], transaction });
  const rates = await EmployeeRate.findAll({ transaction });
  const logs = await TimeLog.findAll({ where: { workDate: range }, transaction });
  const holidays = await Holiday.findAll({ where: { date: range }, transaction });
  const items = await PayslipItem.findAll({ where: { payPeriodId: period.id }, transaction });
  const settings = await getSettings(transaction);

  return employees.flatMap((employee) => {
    const ownLogs = logs.filter((log) => log.employeeId === employee.id);
    const ownItems = items.filter((item) => item.employeeId === employee.id);
    if (!ownLogs.length && !ownItems.length) return [];
    const name = `${employee.firstName} ${employee.lastName}`;
    try {
      const pay = calculatePay({
        ...settings,
        periodEnd: period.endDate,
        lateExempt: employee.lateExempt,
        rates: rates
          .filter((rate) => rate.employeeId === employee.id)
          .map((rate) => ({ effectiveFrom: rate.effectiveFrom, dailyRate: Number(rate.dailyRate) })),
        logs: ownLogs.map((log) => ({
          workDate: log.workDate,
          dayFraction: Number(log.dayFraction),
          lateMinutes: log.lateMinutes,
          otMinutes: log.otMinutes,
        })),
        holidays: holidays.map((entry) => ({ date: entry.date, multiplier: Number(entry.multiplier) })),
        items: ownItems.map((item) => ({ type: item.type, amount: Number(item.amount) })),
      });
      return [{ employeeId: employee.id, employeeNo: employee.employeeNo, name, gcashNumber: employee.gcashNumber, ...pay }];
    } catch (error) {
      throw new HttpError(409, `${name}: ${(error as Error).message}`);
    }
  });
}

async function storedSlips(payPeriodId: number) {
  const slips = await Payslip.findAll({
    where: { payPeriodId },
    include: { model: Employee, as: "employee" },
    order: [[{ model: Employee, as: "employee" }, "lastName", "ASC"]],
  });
  return slips.map((slip) => {
    const employee = slip.employee!;
    const data = slip.get({ plain: true });
    return {
      ...data,
      ...Object.fromEntries(amounts.map((key) => [key, Number(data[key])])) as Record<(typeof amounts)[number], number>,
      employee: undefined,
      employeeNo: employee.employeeNo,
      name: `${employee.firstName} ${employee.lastName}`,
      gcashNumber: employee.gcashNumber,
    };
  });
}

export async function getPeriod(id: number) {
  const period = await findPeriod(id);
  const slips = period.status === "draft" ? await computeSlips(period) : await storedSlips(id);
  const items = await PayslipItem.findAll({ where: { payPeriodId: id }, order: [["id", "ASC"]] });
  return {
    period,
    slips,
    items: items.map((item) => ({ ...item.toJSON(), amount: Number(item.amount) })),
    total: roundMoney(slips.reduce((sum, slip) => sum + slip.netPay, 0)),
  };
}

export function finalizePeriod(id: number, userId: number) {
  return withPayrollLock(async (transaction) => {
    const period = await findDraft(id, transaction);
    const slips = await computeSlips(period, transaction);
    if (!slips.length) throw new HttpError(409, "There is nothing to pay in this cutoff");
    const negative = slips.find((slip) => slip.netPay < 0);
    if (negative) throw new HttpError(409, `${negative.name} has a negative net pay`);
    await Payslip.bulkCreate(slips.map((slip) => ({ ...slip, payPeriodId: id })), {
      transaction,
      fields: ["payPeriodId", "employeeId", "absences", "lateMinutes", "otMinutes", ...amounts],
    });
    await period.update({ status: "finalized", finalizedBy: userId, finalizedAt: new Date() }, { transaction });
  });
}

// Prefixing stops spreadsheet apps from treating a cell as a formula.
const csvCell = (value: unknown) => {
  const text = String(value ?? "");
  return `"${(/^[=+\-@\t\r]/.test(text) ? `'${text}` : text).replaceAll('"', '""')}"`;
};

export async function exportPeriod(id: number) {
  const period = await findPeriod(id);
  if (period.status !== "finalized") throw new HttpError(409, "Finalize the cutoff before exporting it");
  const rows = (await storedSlips(id)).map((slip) =>
    [slip.employeeNo, slip.name, slip.gcashNumber, slip.netPay.toFixed(2)].map(csvCell).join(","),
  );
  return {
    fileName: `gcash-payout-${period.startDate}.csv`,
    content: ["Employee No,Name,GCash Number,Net Pay", ...rows].join("\r\n"),
  };
}

export async function listAdvances() {
  const [advances, items] = await Promise.all([
    CashAdvance.findAll({ order: [["date", "DESC"]] }),
    PayslipItem.findAll({ where: { cashAdvanceId: { [Op.ne]: null as never } } }),
  ]);
  return advances.map((advance) => {
    const repaid = items
      .filter((item) => item.cashAdvanceId === advance.id)
      .reduce((sum, item) => sum + Number(item.amount), 0);
    return { ...advance.toJSON(), amount: Number(advance.amount), balance: roundMoney(Number(advance.amount) - repaid) };
  });
}

export const createAdvance = (data: { employeeId: number; date: string; amount: number; note: string | null }) =>
  CashAdvance.create(data);

interface ItemData {
  employeeId: number;
  type: "allowance" | "deduction";
  category: string;
  description: string | null;
  amount: number;
  cashAdvanceId: number | null;
}

export function addItem(payPeriodId: number, data: ItemData) {
  return withPayrollLock(async (transaction) => {
    await findDraft(payPeriodId, transaction);
    if (data.cashAdvanceId) {
      const advance = await CashAdvance.findByPk(data.cashAdvanceId, { transaction });
      if (data.type !== "deduction" || advance?.employeeId !== data.employeeId) {
        throw new HttpError(400, "A repayment must be a deduction against that employee's cash advance");
      }
      const repaid = Number(
        await PayslipItem.sum("amount", { where: { cashAdvanceId: advance.id }, transaction }),
      ) || 0;
      if (data.amount > roundMoney(Number(advance.amount) - repaid)) {
        throw new HttpError(409, "The repayment is larger than the remaining balance");
      }
    }
    return PayslipItem.create({ payPeriodId, ...data }, { transaction });
  });
}

export function deleteItem(id: number) {
  return withPayrollLock(async (transaction) => {
    const item = await PayslipItem.findByPk(id, { transaction });
    if (!item) throw new HttpError(404, "Item not found");
    await findDraft(item.payPeriodId, transaction);
    await item.destroy({ transaction });
  });
}
