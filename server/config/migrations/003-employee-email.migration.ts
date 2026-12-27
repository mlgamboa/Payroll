import { DataTypes, type QueryInterface } from "sequelize";

export async function up(query: QueryInterface) {
  await query.sequelize.transaction(async (transaction) => {
    await query.addColumn("employees", "email", { type: DataTypes.STRING(254), allowNull: true }, { transaction });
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

export async function down(query: QueryInterface) {
  await query.sequelize.transaction(async (transaction) => {
    await query.addColumn("employees", "gcash_number", { type: DataTypes.STRING(20), allowNull: true }, { transaction });
    const [rows] = await query.sequelize.query("SELECT 1 FROM employees WHERE email IS NOT NULL LIMIT 1", { transaction });
    if (rows.length) throw new Error("Back up and clear employee emails before rollback.");
    await query.removeColumn("employees", "email", { transaction });
  });
}
