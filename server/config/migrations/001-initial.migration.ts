import { DataTypes, type QueryInterface, type Transaction } from "sequelize";
import { seedDefaults } from "../seeders/001-defaults.js";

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

    await queryInterface.createTable("roles", {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      name: { type: DataTypes.STRING(50), allowNull: false, unique: true },
    }, { transaction });
    await queryInterface.createTable("users", {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      first_name: { type: DataTypes.STRING(100), allowNull: false },
      last_name: { type: DataTypes.STRING(100), allowNull: false },
      user_name: { type: DataTypes.STRING(50), allowNull: false, unique: true },
      password_hash: { type: DataTypes.TEXT, allowNull: false },
      role_id: {
        type: DataTypes.INTEGER, allowNull: false,
        references: { model: "roles", key: "id" },
        onDelete: "RESTRICT",
      },
      is_active: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    }, { transaction });
    await queryInterface.createTable("sessions", {
      token_hash: { type: DataTypes.STRING(64), primaryKey: true },
      user_id: {
        type: DataTypes.INTEGER, allowNull: false,
        references: { model: "users", key: "id" },
        onDelete: "CASCADE",
      },
      expires_at: { type: DataTypes.DATE, allowNull: false },
    }, { transaction });
    await queryInterface.createTable("departments", {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      name: { type: DataTypes.STRING(100), allowNull: false, unique: true },
    }, { transaction });
    await queryInterface.createTable("salary_grades", {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      grade: { type: DataTypes.STRING(50), allowNull: false, unique: true },
      daily_rate: { type: DataTypes.DECIMAL(12, 2), allowNull: false },
    }, { transaction });
    await queryInterface.createTable("employees", {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      employee_no: { type: DataTypes.STRING(20), allowNull: false, unique: true },
      first_name: { type: DataTypes.STRING(100), allowNull: false },
      last_name: { type: DataTypes.STRING(100), allowNull: false },
      department_id: {
        type: DataTypes.INTEGER, allowNull: false,
        references: { model: "departments", key: "id" },
        onDelete: "RESTRICT",
      },
      hired_date: { type: DataTypes.DATEONLY, allowNull: true },
      gcash_number: { type: DataTypes.STRING(20), allowNull: true },
      status: { type: DataTypes.STRING(10), allowNull: false, defaultValue: "active" },
      late_exempt: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    }, { transaction });
    await queryInterface.createTable("employee_rates", {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      employee_id: {
        type: DataTypes.INTEGER, allowNull: false,
        references: { model: "employees", key: "id" },
        onDelete: "RESTRICT",
      },
      salary_grade_id: {
        type: DataTypes.INTEGER, allowNull: true,
        references: { model: "salary_grades", key: "id" },
        onDelete: "RESTRICT",
      },
      daily_rate: { type: DataTypes.DECIMAL(12, 2), allowNull: false },
      effective_from: { type: DataTypes.DATEONLY, allowNull: false },
    }, { transaction });
    await queryInterface.addIndex("employee_rates", ["employee_id", "effective_from"], { unique: true, transaction });
    await queryInterface.createTable("shifts", {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      employee_id: {
        type: DataTypes.INTEGER, allowNull: false,
        references: { model: "employees", key: "id" },
        onDelete: "RESTRICT",
      },
      work_date: { type: DataTypes.DATEONLY, allowNull: false },
      start_time: { type: DataTypes.TIME, allowNull: false },
      end_time: { type: DataTypes.TIME, allowNull: false },
    }, { transaction });
    await queryInterface.addIndex("shifts", ["employee_id", "work_date"], { unique: true, transaction });
    await queryInterface.createTable("time_logs", {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      employee_id: {
        type: DataTypes.INTEGER, allowNull: false,
        references: { model: "employees", key: "id" },
        onDelete: "RESTRICT",
      },
      work_date: { type: DataTypes.DATEONLY, allowNull: false },
      time_in: { type: DataTypes.TIME, allowNull: true },
      time_out: { type: DataTypes.TIME, allowNull: true },
      day_fraction: { type: DataTypes.DECIMAL(2, 1), allowNull: false },
      late_minutes: { type: DataTypes.INTEGER, allowNull: false },
      ot_minutes: { type: DataTypes.INTEGER, allowNull: false },
      remarks: { type: DataTypes.STRING, allowNull: true },
    }, { transaction });
    await queryInterface.addIndex("time_logs", ["employee_id", "work_date"], { unique: true, transaction });
    await queryInterface.createTable("holidays", {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      date: { type: DataTypes.DATEONLY, allowNull: false, unique: true },
      name: { type: DataTypes.STRING(100), allowNull: false },
      type: { type: DataTypes.STRING(10), allowNull: false },
      multiplier: { type: DataTypes.DECIMAL(4, 2), allowNull: false },
    }, { transaction });
    await queryInterface.createTable("pay_periods", {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      start_date: { type: DataTypes.DATEONLY, allowNull: false, unique: true },
      end_date: { type: DataTypes.DATEONLY, allowNull: false },
      pay_date: { type: DataTypes.DATEONLY, allowNull: true },
      status: { type: DataTypes.STRING(10), allowNull: false, defaultValue: "draft" },
      finalized_by: {
        type: DataTypes.INTEGER, allowNull: true,
        references: { model: "users", key: "id" },
        onDelete: "RESTRICT",
      },
      finalized_at: { type: DataTypes.DATE, allowNull: true },
    }, { transaction });
    await queryInterface.createTable("payslips", {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      pay_period_id: {
        type: DataTypes.INTEGER, allowNull: false,
        references: { model: "pay_periods", key: "id" },
        onDelete: "RESTRICT",
      },
      employee_id: {
        type: DataTypes.INTEGER, allowNull: false,
        references: { model: "employees", key: "id" },
        onDelete: "RESTRICT",
      },
      daily_rate: { type: DataTypes.DECIMAL(12, 2), allowNull: false },
      days: { type: DataTypes.DECIMAL(5, 1), allowNull: false },
      absences: { type: DataTypes.INTEGER, allowNull: false },
      late_minutes: { type: DataTypes.INTEGER, allowNull: false },
      ot_minutes: { type: DataTypes.INTEGER, allowNull: false },
      basic_pay: { type: DataTypes.DECIMAL(12, 2), allowNull: false },
      late_deduction: { type: DataTypes.DECIMAL(12, 2), allowNull: false },
      ot_pay: { type: DataTypes.DECIMAL(12, 2), allowNull: false },
      holiday_pay: { type: DataTypes.DECIMAL(12, 2), allowNull: false },
      allowances: { type: DataTypes.DECIMAL(12, 2), allowNull: false },
      deductions: { type: DataTypes.DECIMAL(12, 2), allowNull: false },
      net_pay: { type: DataTypes.DECIMAL(12, 2), allowNull: false },
    }, { transaction });
    await queryInterface.addIndex("payslips", ["pay_period_id", "employee_id"], { unique: true, transaction });
    await queryInterface.createTable("cash_advances", {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      employee_id: {
        type: DataTypes.INTEGER, allowNull: false,
        references: { model: "employees", key: "id" },
        onDelete: "RESTRICT",
      },
      date: { type: DataTypes.DATEONLY, allowNull: false },
      amount: { type: DataTypes.DECIMAL(12, 2), allowNull: false },
      note: { type: DataTypes.STRING, allowNull: true },
    }, { transaction });
    await queryInterface.createTable("payslip_items", {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      pay_period_id: {
        type: DataTypes.INTEGER, allowNull: false,
        references: { model: "pay_periods", key: "id" },
        onDelete: "RESTRICT",
      },
      employee_id: {
        type: DataTypes.INTEGER, allowNull: false,
        references: { model: "employees", key: "id" },
        onDelete: "RESTRICT",
      },
      type: { type: DataTypes.STRING(10), allowNull: false },
      category: { type: DataTypes.STRING(50), allowNull: false },
      description: { type: DataTypes.STRING, allowNull: true },
      amount: { type: DataTypes.DECIMAL(12, 2), allowNull: false },
      cash_advance_id: {
        type: DataTypes.INTEGER, allowNull: true,
        references: { model: "cash_advances", key: "id" },
        onDelete: "RESTRICT",
      },
    }, { transaction });
    await queryInterface.createTable("settings", {
      key: { type: DataTypes.STRING(50), primaryKey: true },
      value: { type: DataTypes.DECIMAL(8, 2), allowNull: false },
    }, { transaction });

    await seedDefaults(queryInterface, transaction);
  });
}

export async function down(queryInterface: QueryInterface) {
  await queryInterface.sequelize.transaction(async (transaction) => {
    const tables = [
      "settings", "payslip_items", "cash_advances", "payslips", "pay_periods", "holidays",
      "time_logs", "shifts", "employee_rates", "employees", "salary_grades", "departments",
      "sessions", "users", "roles",
    ];
    await queryInterface.sequelize.query(`LOCK TABLE ${tables.join(", ")} IN ACCESS EXCLUSIVE MODE`, { transaction });
    const [rows] = await queryInterface.sequelize.query(`
      SELECT 1 FROM roles WHERE name NOT IN ('admin', 'staff')
      UNION ALL SELECT 1 FROM departments WHERE name NOT IN ('Cake', 'Kitchen', 'Cafe')
      UNION ALL SELECT 1 FROM settings
        WHERE (key, value) NOT IN (('ot_multiplier', 1), ('ot_multiplier', 1.25), ('hours_per_day', 8))
      LIMIT 1
    `, { transaction });
    if (rows.length) throw new Error("Cannot remove customized defaults.");
    for (const table of tables) {
      if (!["settings", "roles", "departments"].includes(table)) {
        const [data] = await queryInterface.sequelize.query(`SELECT 1 FROM "${table}" LIMIT 1`, { transaction });
        if (data.length) throw new Error(`Cannot drop nonempty table: ${table}`);
      }
      await queryInterface.dropTable(table, { transaction });
    }
  });
}
