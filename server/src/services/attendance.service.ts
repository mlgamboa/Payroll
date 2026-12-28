import { Holiday, Shift, TimeLog } from "../../config/models/attendance.model.js";
import { Employee } from "../../config/models/employee.model.js";
import { HttpError } from "../middleware/error.middleware.js";
import { missedMinutes } from "../shared/attendance-time.js";
import { assertOpenDate, withPayrollLock } from "./payroll-lock.service.js";

export interface AttendanceEntry {
  employeeId: number;
  status: "none" | "present" | "half" | "absent" | "custom" | "leave";
  regularMinutes?: number | null;
  shiftStart: string;
  shiftEnd: string;
  timeIn: string | null;
  timeOut: string | null;
  lateMinutes?: number;
  otMinutes: number;
  remarks: string | null;
}

const fractions = { present: 1, half: 0.5, absent: 0, leave: 1 };

function lateFor(entry: AttendanceEntry) {
  if (entry.status === "absent" || entry.status === "leave") return 0;
  if (entry.lateMinutes !== undefined) return entry.lateMinutes;
  if (entry.status !== "present") return 0;
  return missedMinutes(entry.shiftStart, entry.shiftEnd, entry.timeIn, entry.timeOut);
}

export async function getDay(date: string) {
  const [employees, shifts, logs] = await Promise.all([
    Employee.findAll({ order: [["lastName", "ASC"], ["firstName", "ASC"]] }),
    Shift.findAll({ where: { workDate: date } }),
    TimeLog.findAll({ where: { workDate: date } }),
  ]);
  return employees.flatMap((employee) => {
    const log = logs.find((item) => item.employeeId === employee.id);
    if (!log && employee.status !== "active") return [];
    const shift = shifts.find((item) => item.employeeId === employee.id);
    const status = !log ? "none" : log.leaveType ? "leave" : log.regularMinutes != null ? "custom"
      : ({ 1: "present", 0.5: "half", 0: "absent" } as const)[Number(log.dayFraction) as 0 | 0.5 | 1];
    return [{
      employeeId: employee.id,
      name: `${employee.firstName} ${employee.lastName}`,
      status,
      regularMinutes: log?.regularMinutes ?? null,
      shiftStart: shift?.startTime.slice(0, 5) ?? null,
      shiftEnd: shift?.endTime.slice(0, 5) ?? null,
      timeIn: log?.timeIn?.slice(0, 5) ?? null,
      timeOut: log?.timeOut?.slice(0, 5) ?? null,
      lateMinutes: log?.lateMinutes ?? null,
      otMinutes: log?.otMinutes ?? 0,
      remarks: log?.remarks ?? null,
    }];
  });
}

export function saveDay(date: string, entries: AttendanceEntry[]) {
  return withPayrollLock(async (transaction) => {
    await assertOpenDate(date, transaction);
    for (const entry of entries) {
      const where = { employeeId: entry.employeeId, workDate: date };
      if (entry.status === "none") {
        await TimeLog.destroy({ where, transaction });
        await Shift.destroy({ where, transaction });
        continue;
      }
      const shift = { ...where, startTime: entry.shiftStart, endTime: entry.shiftEnd };
      // Paid leave is a full paid day with no punches, lateness or overtime.
      const absent = entry.status === "absent" || entry.status === "leave";
      const log = {
        ...where,
        timeIn: absent ? null : entry.timeIn,
        timeOut: absent ? null : entry.timeOut,
        dayFraction: entry.status === "custom" ? null : fractions[entry.status],
        regularMinutes: entry.regularMinutes ?? null,
        lateMinutes: lateFor(entry),
        otMinutes: absent ? 0 : entry.otMinutes,
        leaveType: entry.status === "leave" ? "paid" as const : null,
        remarks: entry.remarks,
      };
      const oldShift = await Shift.findOne({ where, transaction });
      const oldLog = await TimeLog.findOne({ where, transaction });
      await (oldShift ? oldShift.update(shift, { transaction }) : Shift.create(shift, { transaction }));
      await (oldLog ? oldLog.update(log, { transaction }) : TimeLog.create(log, { transaction }));
    }
  });
}

export const listHolidays = () => Holiday.findAll({ order: [["date", "DESC"]] });

export function createHoliday(data: { date: string; name: string; type: "regular" | "special"; multiplier: number }) {
  return withPayrollLock(async (transaction) => {
    await assertOpenDate(data.date, transaction);
    return Holiday.create(data, { transaction });
  });
}

export function deleteHoliday(id: number) {
  return withPayrollLock(async (transaction) => {
    const holiday = await Holiday.findByPk(id, { transaction });
    if (!holiday) throw new HttpError(404, "Holiday not found");
    await assertOpenDate(holiday.date, transaction);
    await holiday.destroy({ transaction });
  });
}
