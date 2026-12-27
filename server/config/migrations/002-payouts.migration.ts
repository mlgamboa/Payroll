import type { QueryInterface } from "sequelize";

export async function up(query: QueryInterface) {
  await query.sequelize.transaction(async (transaction) => {
    await query.sequelize.query(`
      ALTER TABLE time_logs
        ALTER COLUMN day_fraction DROP NOT NULL,
        ADD COLUMN regular_minutes integer,
        ADD CHECK ((regular_minutes IS NULL) <> (day_fraction IS NULL)),
        ADD CHECK (regular_minutes BETWEEN 1 AND 1440);
      ALTER TABLE payslips ALTER COLUMN days TYPE numeric(10,6);
      ALTER TABLE pay_periods ADD COLUMN allowance_date date,
        ADD CHECK (allowance_date IS NULL OR (pay_date IS NOT NULL AND allowance_date > pay_date));
      UPDATE pay_periods SET pay_date = COALESCE(pay_date, end_date + 5),
        allowance_date = COALESCE(pay_date, end_date + 5) + 5 WHERE status = 'draft';
      UPDATE settings SET value = 1.25 WHERE key = 'ot_multiplier' AND value = 1;
    `, { transaction });
  });
}
