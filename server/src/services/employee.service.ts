import type { CreationAttributes, Transaction } from "sequelize";
import {
  Department, Employee, EmployeeRate, SalaryGrade,
} from "../../config/models/employee.model.js";
import { HttpError } from "../middleware/error.middleware.js";
import { today, withPayrollLock } from "./payroll-lock.service.js";

export const listDepartments = () => Department.findAll({ order: [["name", "ASC"]] });
export const listGrades = () => SalaryGrade.findAll({ order: [["grade", "ASC"]] });

export async function saveDepartment(data: { name: string }, id?: number) {
  if (id === undefined) return Department.create(data);
  const department = await Department.findByPk(id);
  if (!department) throw new HttpError(404, "Department not found");
  return department.update(data);
}

export async function saveGrade(data: { grade: string; dailyRate: number }, id?: number) {
  if (id === undefined) return SalaryGrade.create(data);
  const grade = await SalaryGrade.findByPk(id);
  if (!grade) throw new HttpError(404, "Salary grade not found");
  return grade.update(data);
}

export async function listEmployees() {
  const employees = await Employee.findAll({
    include: [
      { model: Department, as: "department" },
      { model: EmployeeRate, as: "rates" },
    ],
    order: [["lastName", "ASC"], ["firstName", "ASC"]],
  });
  const date = today();
  return employees.map((employee) => {
    const rates = [...(employee.rates ?? [])].sort((a, b) => b.effectiveFrom.localeCompare(a.effectiveFrom));
    const current = rates.find((rate) => rate.effectiveFrom <= date);
    return { ...employee.toJSON(), currentRate: current ? Number(current.dailyRate) : null, rates };
  });
}

type EmployeeData = CreationAttributes<Employee>;
interface RateData {
  dailyRate: number;
  effectiveFrom: string;
  salaryGradeId: number | null;
}

async function writeRate(employeeId: number, data: RateData, transaction: Transaction) {
  const existing = await EmployeeRate.findOne({
    where: { employeeId, effectiveFrom: data.effectiveFrom },
    transaction,
  });
  return existing
    ? existing.update(data, { transaction })
    : EmployeeRate.create({ employeeId, ...data }, { transaction });
}

export function createEmployee({ rate, ...data }: EmployeeData & { rate: RateData }) {
  return withPayrollLock(async (transaction) => {
    const employee = await Employee.create(data, { transaction });
    await writeRate(employee.id, rate, transaction);
    return employee;
  });
}

export async function updateEmployee(id: number, data: Partial<EmployeeData>) {
  const employee = await Employee.findByPk(id);
  if (!employee) throw new HttpError(404, "Employee not found");
  return employee.update(data);
}

export function saveRate(employeeId: number, data: RateData) {
  return withPayrollLock(async (transaction) => {
    if (!(await Employee.findByPk(employeeId, { transaction }))) throw new HttpError(404, "Employee not found");
    return writeRate(employeeId, data, transaction);
  });
}
