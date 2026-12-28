import {
  DataTypes, Model,
  type CreationOptional, type InferAttributes, type InferCreationAttributes, type NonAttribute,
} from "sequelize";
import { database } from "../database.config.js";

const id = { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true } as const;

export class Department extends Model<InferAttributes<Department>, InferCreationAttributes<Department>> {
  declare id: CreationOptional<number>;
  declare name: string;
}
Department.init({ id, name: DataTypes.STRING }, { sequelize: database, tableName: "departments" });

export class SalaryGrade extends Model<InferAttributes<SalaryGrade>, InferCreationAttributes<SalaryGrade>> {
  declare id: CreationOptional<number>;
  declare grade: string;
  declare dailyRate: number | string;
}
SalaryGrade.init(
  { id, grade: DataTypes.STRING, dailyRate: DataTypes.DECIMAL(12, 2) },
  { sequelize: database, tableName: "salary_grades" },
);

type EmployeeOmit = { omit: "department" | "rates" };
export class Employee extends Model<InferAttributes<Employee, EmployeeOmit>, InferCreationAttributes<Employee, EmployeeOmit>> {
  declare id: CreationOptional<number>;
  declare employeeNo: string;
  declare firstName: string;
  declare lastName: string;
  declare departmentId: number;
  declare hiredDate: string | null;
  declare email: string | null;
  declare status: CreationOptional<"active" | "inactive">;
  declare lateExempt: CreationOptional<boolean>;
  declare premiumExempt: CreationOptional<boolean>;
  declare department?: NonAttribute<Department>;
  declare rates?: NonAttribute<EmployeeRate[]>;
}
Employee.init(
  {
    id,
    employeeNo: DataTypes.STRING,
    firstName: DataTypes.STRING,
    lastName: DataTypes.STRING,
    departmentId: DataTypes.INTEGER,
    hiredDate: DataTypes.DATEONLY,
    email: DataTypes.STRING(254),
    status: { type: DataTypes.STRING, defaultValue: "active" },
    lateExempt: { type: DataTypes.BOOLEAN, defaultValue: false },
    premiumExempt: { type: DataTypes.BOOLEAN, defaultValue: false },
  },
  { sequelize: database, tableName: "employees" },
);

export class EmployeeRate extends Model<InferAttributes<EmployeeRate>, InferCreationAttributes<EmployeeRate>> {
  declare id: CreationOptional<number>;
  declare employeeId: number;
  declare salaryGradeId: number | null;
  declare dailyRate: number | string;
  declare effectiveFrom: string;
}
EmployeeRate.init(
  {
    id,
    employeeId: DataTypes.INTEGER,
    salaryGradeId: DataTypes.INTEGER,
    dailyRate: DataTypes.DECIMAL(12, 4),
    effectiveFrom: DataTypes.DATEONLY,
  },
  { sequelize: database, tableName: "employee_rates" },
);

Employee.belongsTo(Department, { foreignKey: "departmentId", as: "department" });
Employee.hasMany(EmployeeRate, { foreignKey: "employeeId", as: "rates" });
