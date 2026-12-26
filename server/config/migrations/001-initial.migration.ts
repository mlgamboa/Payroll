import { DataTypes, type ModelAttributeColumnOptions, type QueryInterface, type Transaction } from "sequelize";

const id = { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true };
const required = (type: ModelAttributeColumnOptions["type"]) => ({ type, allowNull: false });
const optional = (type: ModelAttributeColumnOptions["type"]) => ({ type, allowNull: true });
const unique = (type: ModelAttributeColumnOptions["type"]) => ({ ...required(type), unique: true });
const money = required(DataTypes.DECIMAL(12, 2));
const ref = (table: string, onDelete: "CASCADE" | "RESTRICT" = "RESTRICT", allowNull = false) => ({
  type: DataTypes.INTEGER,
  allowNull,
  references: { model: table, key: "id" },
  onDelete,
});

async function removeEmailLoginTables(queryInterface: QueryInterface, transaction: Transaction) {
  const [columns] = await queryInterface.sequelize.query(
    "SELECT 1 FROM information_schema.columns WHERE table_schema = current_schema() AND table_name = 'users' AND column_name = 'email'",
    { transaction },
  );
  if (!columns.length) return;
  const [accounts] = await queryInterface.sequelize.query("SELECT 1 FROM users LIMIT 1", { transaction });
  if (accounts.length) {
    throw new Error("The old email-based users table has accounts. Back it up and remove it before migrating.");
  }
  await queryInterface.sequelize.query("DROP TABLE IF EXISTS sessions, users", { transaction });
}

export async function up(queryInterface: QueryInterface) {
  await queryInterface.sequelize.transaction(async (transaction) => {
    await removeEmailLoginTables(queryInterface, transaction);
    const create = (table: string, columns: Parameters<QueryInterface["createTable"]>[1]) =>
      queryInterface.createTable(table, columns, { transaction });
    const uniqueIndex = (table: string, fields: string[]) =>
      queryInterface.addIndex(table, fields, { unique: true, transaction });

    await create("roles", { id, name: unique(DataTypes.STRING(50)) });
    await create("users", {
      id,
      first_name: required(DataTypes.STRING(100)),
      last_name: required(DataTypes.STRING(100)),
      user_name: unique(DataTypes.STRING(50)),
      password_hash: required(DataTypes.TEXT),
      role_id: ref("roles"),
      is_active: { ...required(DataTypes.BOOLEAN), defaultValue: true },
    });
    await create("sessions", {
      token_hash: { type: DataTypes.STRING(64), primaryKey: true },
      user_id: ref("users", "CASCADE"),
      expires_at: required(DataTypes.DATE),
    });
    await create("departments", { id, name: unique(DataTypes.STRING(100)) });
    await create("salary_grades", { id, grade: unique(DataTypes.STRING(50)), daily_rate: money });
    await create("employees", {
      id,
      employee_no: unique(DataTypes.STRING(20)),
      first_name: required(DataTypes.STRING(100)),
      last_name: required(DataTypes.STRING(100)),
      department_id: ref("departments"),
      hired_date: optional(DataTypes.DATEONLY),
      gcash_number: optional(DataTypes.STRING(20)),
      status: { ...required(DataTypes.STRING(10)), defaultValue: "active" },
      late_exempt: { ...required(DataTypes.BOOLEAN), defaultValue: false },
    });
    await create("employee_rates", {
      id,
      employee_id: ref("employees"),
      salary_grade_id: ref("salary_grades", "RESTRICT", true),
      daily_rate: money,
      effective_from: required(DataTypes.DATEONLY),
    });
    await uniqueIndex("employee_rates", ["employee_id", "effective_from"]);
    await create("shifts", {
      id,
      employee_id: ref("employees"),
      work_date: required(DataTypes.DATEONLY),
      start_time: required(DataTypes.TIME),
      end_time: required(DataTypes.TIME),
    });
    await uniqueIndex("shifts", ["employee_id", "work_date"]);
    await create("time_logs", {
      id,
      employee_id: ref("employees"),
      work_date: required(DataTypes.DATEONLY),
      time_in: optional(DataTypes.TIME),
      time_out: optional(DataTypes.TIME),
      day_fraction: required(DataTypes.DECIMAL(2, 1)),
      late_minutes: required(DataTypes.INTEGER),
      ot_minutes: required(DataTypes.INTEGER),
      remarks: optional(DataTypes.STRING),
    });
    await uniqueIndex("time_logs", ["employee_id", "work_date"]);
    await create("holidays", {
      id,
      date: unique(DataTypes.DATEONLY),
      name: required(DataTypes.STRING(100)),
      type: required(DataTypes.STRING(10)),
      multiplier: required(DataTypes.DECIMAL(4, 2)),
    });
    await create("pay_periods", {
      id,
      start_date: unique(DataTypes.DATEONLY),
      end_date: required(DataTypes.DATEONLY),
      pay_date: optional(DataTypes.DATEONLY),
      status: { ...required(DataTypes.STRING(10)), defaultValue: "draft" },
      finalized_by: ref("users", "RESTRICT", true),
      finalized_at: optional(DataTypes.DATE),
    });
    await create("payslips", {
      id,
      pay_period_id: ref("pay_periods"),
      employee_id: ref("employees"),
      daily_rate: money,
      days: required(DataTypes.DECIMAL(5, 1)),
      absences: required(DataTypes.INTEGER),
      late_minutes: required(DataTypes.INTEGER),
      ot_minutes: required(DataTypes.INTEGER),
      basic_pay: money,
      late_deduction: money,
      ot_pay: money,
      holiday_pay: money,
      allowances: money,
      deductions: money,
      net_pay: money,
    });
    await uniqueIndex("payslips", ["pay_period_id", "employee_id"]);
    await create("cash_advances", {
      id,
      employee_id: ref("employees"),
      date: required(DataTypes.DATEONLY),
      amount: money,
      note: optional(DataTypes.STRING),
    });
    await create("payslip_items", {
      id,
      pay_period_id: ref("pay_periods"),
      employee_id: ref("employees"),
      type: required(DataTypes.STRING(10)),
      category: required(DataTypes.STRING(50)),
      description: optional(DataTypes.STRING),
      amount: money,
      cash_advance_id: ref("cash_advances", "RESTRICT", true),
    });
    await create("settings", {
      key: { type: DataTypes.STRING(50), primaryKey: true },
      value: required(DataTypes.DECIMAL(8, 2)),
    });

    await queryInterface.bulkInsert("roles", [{ name: "admin" }, { name: "staff" }], { transaction });
    await queryInterface.bulkInsert(
      "departments",
      [{ name: "Cake" }, { name: "Kitchen" }, { name: "Cafe" }],
      { transaction },
    );
    await queryInterface.bulkInsert(
      "settings",
      [{ key: "ot_multiplier", value: 1 }, { key: "hours_per_day", value: 8 }],
      { transaction },
    );
  });
}
