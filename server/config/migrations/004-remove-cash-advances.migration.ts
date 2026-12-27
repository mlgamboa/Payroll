import type { QueryInterface } from "sequelize";

export async function up(query: QueryInterface) {
  await query.sequelize.transaction(async (transaction) => {
    await query.sequelize.query("LOCK TABLE cash_advances IN ACCESS EXCLUSIVE MODE", { transaction });
    const [rows] = await query.sequelize.query("SELECT 1 FROM cash_advances LIMIT 1", { transaction });
    if (rows.length) throw new Error("Back up and reconcile existing cash advances before removing the table.");
    await query.removeColumn("payslip_items", "cash_advance_id", { transaction });
    await query.dropTable("cash_advances", { transaction });
  });
}
