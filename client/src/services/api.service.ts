export interface User { id: number; userName: string; firstName: string; lastName: string; role: string }
export interface Department { id: number; name: string }
export interface SalaryGrade { id: number; grade: string; dailyRate: string }
export interface Rate { id: number; dailyRate: string; effectiveFrom: string; salaryGradeId: number | null }
export interface Employee {
  id: number;
  employeeNo: string;
  firstName: string;
  lastName: string;
  departmentId: number;
  department: Department;
  hiredDate: string | null;
  email: string | null;
  status: "active" | "inactive";
  lateExempt: boolean;
  premiumExempt: boolean;
  currentRate: number | null;
  rates: Rate[];
}
export interface AttendanceRow {
  employeeId: number;
  name: string;
  status: "none" | "present" | "half" | "absent" | "custom" | "leave";
  regularMinutes: number | null;
  shiftStart: string | null;
  shiftEnd: string | null;
  timeIn: string | null;
  timeOut: string | null;
  lateMinutes: number | null;
  otMinutes: number;
  remarks: string | null;
}
export interface Holiday { id: number; date: string; name: string; type: string; multiplier: string }
export interface PayPeriod {
  id: number;
  startDate: string;
  endDate: string;
  payDate: string | null;
  allowanceDate: string | null;
  status: "draft" | "finalized";
}
export interface Payslip {
  employeeId: number;
  employeeNo: string;
  name: string;
  dailyRate: number;
  days: number;
  leaveDays: number;
  absences: number;
  lateMinutes: number;
  otMinutes: number;
  basicPay: number;
  leavePay: number;
  lateDeduction: number;
  otPay: number;
  holidayPay: number;
  allowances: number;
  deductions: number;
  netPay: number;
  salaryPay: number;
  allowancePay: number;
}
export interface PayItem {
  id: number;
  employeeId: number;
  type: "allowance" | "deduction";
  category: string;
  description: string | null;
  amount: number;
}
export interface PeriodDetail {
  period: PayPeriod;
  slips: Payslip[];
  items: PayItem[];
  total: number;
  salaryTotal: number;
  allowanceTotal: number;
}
export interface Settings { otMultiplier: number; holidayOtMultiplier: number; hoursPerDay: number }

export const unauthorizedEvent = "payroll:unauthorized";

export async function api<T = unknown>(path: string, method = "GET", body?: unknown): Promise<T> {
  const response = await fetch(`/api${path}`, {
    method,
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    if (response.status === 401 && path !== "/login") window.dispatchEvent(new Event(unauthorizedEvent));
    throw new Error(data?.error ?? "The server is unavailable");
  }
  return data as T;
}
