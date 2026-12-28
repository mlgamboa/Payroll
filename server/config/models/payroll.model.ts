import {
  DataTypes, Model,
  type CreationOptional, type InferAttributes, type InferCreationAttributes, type NonAttribute,
} from "sequelize";
import { database } from "../database.config.js";
import { Employee } from "./employee.model.js";

const id = { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true } as const;
const money = DataTypes.DECIMAL(12, 2);

export class PayPeriod extends Model<InferAttributes<PayPeriod>, InferCreationAttributes<PayPeriod>> {
  declare id: CreationOptional<number>;
  declare startDate: string;
  declare endDate: string;
  declare payDate: string | null;
  declare allowanceDate: string | null;
  declare status: CreationOptional<"draft" | "finalized">;
  declare finalizedBy: number | null;
  declare finalizedAt: Date | null;
}
PayPeriod.init(
  {
    id,
    startDate: DataTypes.DATEONLY,
    endDate: DataTypes.DATEONLY,
    payDate: DataTypes.DATEONLY,
    allowanceDate: DataTypes.DATEONLY,
    status: { type: DataTypes.STRING, defaultValue: "draft" },
    finalizedBy: DataTypes.INTEGER,
    finalizedAt: DataTypes.DATE,
  },
  { sequelize: database, tableName: "pay_periods" },
);

export class Payslip extends Model<
  InferAttributes<Payslip, { omit: "employee" }>,
  InferCreationAttributes<Payslip, { omit: "employee" }>
> {
  declare id: CreationOptional<number>;
  declare payPeriodId: number;
  declare employeeId: number;
  declare dailyRate: number | string;
  declare days: number | string;
  declare leaveDays: CreationOptional<number | string>;
  declare absences: number;
  declare lateMinutes: number;
  declare otMinutes: number;
  declare basicPay: number | string;
  declare leavePay: CreationOptional<number | string>;
  declare lateDeduction: number | string;
  declare otPay: number | string;
  declare holidayPay: number | string;
  declare allowances: number | string;
  declare deductions: number | string;
  declare netPay: number | string;
  declare employee?: NonAttribute<Employee>;
}
Payslip.init(
  {
    id,
    payPeriodId: DataTypes.INTEGER,
    employeeId: DataTypes.INTEGER,
    dailyRate: DataTypes.DECIMAL(12, 4),
    days: DataTypes.DECIMAL(10, 6),
    leaveDays: { type: DataTypes.DECIMAL(10, 6), defaultValue: 0 },
    absences: DataTypes.INTEGER,
    lateMinutes: DataTypes.INTEGER,
    otMinutes: DataTypes.INTEGER,
    basicPay: money,
    leavePay: { type: money, defaultValue: 0 },
    lateDeduction: money,
    otPay: money,
    holidayPay: money,
    allowances: money,
    deductions: money,
    netPay: money,
  },
  { sequelize: database, tableName: "payslips" },
);

export class PayslipItem extends Model<InferAttributes<PayslipItem>, InferCreationAttributes<PayslipItem>> {
  declare id: CreationOptional<number>;
  declare payPeriodId: number;
  declare employeeId: number;
  declare type: "allowance" | "deduction";
  declare category: string;
  declare description: string | null;
  declare amount: number | string;
}
PayslipItem.init(
  {
    id,
    payPeriodId: DataTypes.INTEGER,
    employeeId: DataTypes.INTEGER,
    type: DataTypes.STRING,
    category: DataTypes.STRING,
    description: DataTypes.STRING,
    amount: money,
  },
  { sequelize: database, tableName: "payslip_items" },
);

export class Setting extends Model<InferAttributes<Setting>, InferCreationAttributes<Setting>> {
  declare key: string;
  declare value: number | string;
}
Setting.init(
  { key: { type: DataTypes.STRING, primaryKey: true }, value: DataTypes.DECIMAL(8, 2) },
  { sequelize: database, tableName: "settings" },
);

Payslip.belongsTo(Employee, { foreignKey: "employeeId", as: "employee" });
