import {
  DataTypes, Model,
  type CreationOptional, type InferAttributes, type InferCreationAttributes, type NonAttribute,
} from "sequelize";
import { database } from "../database.config.js";

export class Role extends Model<InferAttributes<Role>, InferCreationAttributes<Role>> {
  declare id: CreationOptional<number>;
  declare name: string;
}
Role.init(
  { id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true }, name: DataTypes.STRING },
  { sequelize: database, tableName: "roles" },
);

export class User extends Model<InferAttributes<User, { omit: "role" }>, InferCreationAttributes<User, { omit: "role" }>> {
  declare id: CreationOptional<number>;
  declare firstName: string;
  declare lastName: string;
  declare userName: string;
  declare passwordHash: string;
  declare roleId: number;
  declare isActive: CreationOptional<boolean>;
  declare role?: NonAttribute<Role>;
}
User.init(
  {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    firstName: DataTypes.STRING,
    lastName: DataTypes.STRING,
    userName: DataTypes.STRING,
    passwordHash: DataTypes.TEXT,
    roleId: DataTypes.INTEGER,
    isActive: { type: DataTypes.BOOLEAN, defaultValue: true },
  },
  { sequelize: database, tableName: "users" },
);

export class Session extends Model<InferAttributes<Session, { omit: "user" }>, InferCreationAttributes<Session, { omit: "user" }>> {
  declare tokenHash: string;
  declare userId: number;
  declare expiresAt: Date;
  declare user?: NonAttribute<User>;
}
Session.init(
  {
    tokenHash: { type: DataTypes.STRING(64), primaryKey: true },
    userId: DataTypes.INTEGER,
    expiresAt: DataTypes.DATE,
  },
  { sequelize: database, tableName: "sessions" },
);

User.belongsTo(Role, { foreignKey: "roleId", as: "role" });
Session.belongsTo(User, { foreignKey: "userId", as: "user" });
