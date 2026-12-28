import type { QueryInterface } from "sequelize";

export async function up(query: QueryInterface) {
  await query.sequelize.transaction(async (transaction) => {
    await query.sequelize.query(`
      ALTER TABLE time_logs ADD COLUMN leave_type varchar(20),
        ADD CHECK (leave_type IS NULL OR (leave_type = 'paid' AND day_fraction = 1));
      ALTER TABLE payslips ADD COLUMN leave_days numeric(10,6) NOT NULL DEFAULT 0,
        ADD COLUMN leave_pay numeric(12,2) NOT NULL DEFAULT 0;
    `, { transaction });
  });
}

export async function down(query: QueryInterface) {
  await query.sequelize.transaction(async (transaction) => {
    await query.sequelize.query("LOCK TABLE time_logs, payslips IN ACCESS EXCLUSIVE MODE", { transaction });
    const [rows] = await query.sequelize.query(`
      SELECT 1 FROM time_logs WHERE leave_type IS NOT NULL
      UNION ALL SELECT 1 FROM payslips WHERE leave_days <> 0 OR leave_pay <> 0
      LIMIT 1
    `, { transaction });
    if (rows.length) throw new Error("Back up and reconcile paid leave before rollback.");
    await query.sequelize.query(`
      ALTER TABLE time_logs DROP COLUMN leave_type;
      ALTER TABLE payslips DROP COLUMN leave_days, DROP COLUMN leave_pay;
    `, { transaction });
  });
}
