import type { QueryInterface } from "sequelize";

export async function up(query: QueryInterface) {
  await query.sequelize.transaction(async (transaction) => {
    await query.sequelize.query("ALTER TABLE employees ADD COLUMN email varchar(254)", { transaction });
    const [existing] = await query.sequelize.query(
      "SELECT 1 FROM employees WHERE gcash_number IS NOT NULL AND gcash_number <> '' LIMIT 1",
      { transaction },
    );
    if (existing.length) {
      throw new Error("Back up and clear existing employee GCash numbers before replacing the column with email.");
    }
    await query.removeColumn("employees", "gcash_number", { transaction });
  });
}
