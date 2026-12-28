import {
  DataTypes, Model,
  type CreationOptional, type InferAttributes, type InferCreationAttributes,
} from "sequelize";
import { database } from "../database.config.js";

const id = { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true } as const;

export class Shift extends Model<InferAttributes<Shift>, InferCreationAttributes<Shift>> {
  declare id: CreationOptional<number>;
  declare employeeId: number;
  declare workDate: string;
  declare startTime: string;
  declare endTime: string;
}
Shift.init(
  { id, employeeId: DataTypes.INTEGER, workDate: DataTypes.DATEONLY, startTime: DataTypes.TIME, endTime: DataTypes.TIME },
  { sequelize: database, tableName: "shifts" },
);

export class TimeLog extends Model<InferAttributes<TimeLog>, InferCreationAttributes<TimeLog>> {
  declare id: CreationOptional<number>;
  declare employeeId: number;
  declare workDate: string;
  declare timeIn: string | null;
  declare timeOut: string | null;
  declare dayFraction: number | string | null;
  declare regularMinutes: number | null;
  declare lateMinutes: number;
  declare otMinutes: number;
  declare leaveType: "paid" | null;
  declare remarks: string | null;
}
TimeLog.init(
  {
    id,
    employeeId: DataTypes.INTEGER,
    workDate: DataTypes.DATEONLY,
    timeIn: DataTypes.TIME,
    timeOut: DataTypes.TIME,
    dayFraction: DataTypes.DECIMAL(2, 1),
    regularMinutes: DataTypes.INTEGER,
    lateMinutes: DataTypes.INTEGER,
    otMinutes: DataTypes.INTEGER,
    leaveType: DataTypes.STRING(20),
    remarks: DataTypes.STRING,
  },
  { sequelize: database, tableName: "time_logs" },
);

export class Holiday extends Model<InferAttributes<Holiday>, InferCreationAttributes<Holiday>> {
  declare id: CreationOptional<number>;
  declare date: string;
  declare name: string;
  declare type: "regular" | "special";
  declare multiplier: number | string;
}
Holiday.init(
  { id, date: DataTypes.DATEONLY, name: DataTypes.STRING, type: DataTypes.STRING, multiplier: DataTypes.DECIMAL(4, 2) },
  { sequelize: database, tableName: "holidays" },
);
