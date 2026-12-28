import type { QueryInterface } from "sequelize";

export async function up(query: QueryInterface) {
  await query.sequelize.query("ALTER TABLE employees ADD COLUMN premium_exempt boolean NOT NULL DEFAULT false");
}

export async function down(query: QueryInterface) {
  await query.sequelize.transaction(async (transaction) => {
    await query.sequelize.query("LOCK TABLE employees IN ACCESS EXCLUSIVE MODE", { transaction });
    const [rows] = await query.sequelize.query("SELECT 1 FROM employees WHERE premium_exempt LIMIT 1", { transaction });
    if (rows.length) throw new Error("Clear the no holiday/OT premium setting on employees before rollback.");
    await query.sequelize.query("ALTER TABLE employees DROP COLUMN premium_exempt", { transaction });
  });
}
