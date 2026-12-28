import type { QueryInterface } from "sequelize";

// Four decimals keep monthly-derived rates exact enough, e.g. 18,000 / 26 = 692.3077.
export async function up(query: QueryInterface) {
  await query.sequelize.transaction(async (transaction) => {
    await query.sequelize.query(`
      ALTER TABLE employee_rates ALTER COLUMN daily_rate TYPE numeric(12,4);
      ALTER TABLE payslips ALTER COLUMN daily_rate TYPE numeric(12,4);
    `, { transaction });
  });
}

export async function down(query: QueryInterface) {
  await query.sequelize.transaction(async (transaction) => {
    await query.sequelize.query("LOCK TABLE employee_rates, payslips IN ACCESS EXCLUSIVE MODE", { transaction });
    const [rows] = await query.sequelize.query(`
      SELECT 1 FROM employee_rates WHERE daily_rate <> round(daily_rate, 2)
      UNION ALL SELECT 1 FROM payslips WHERE daily_rate <> round(daily_rate, 2)
      LIMIT 1
    `, { transaction });
    if (rows.length) throw new Error("Round daily rates to two decimals before rollback.");
    await query.sequelize.query(`
      ALTER TABLE employee_rates ALTER COLUMN daily_rate TYPE numeric(12,2);
      ALTER TABLE payslips ALTER COLUMN daily_rate TYPE numeric(12,2);
    `, { transaction });
  });
}
