import { DataTypes, type QueryInterface } from "sequelize";

export async function up(query: QueryInterface) {
  await query.sequelize.transaction(async (transaction) => {
    await query.sequelize.query("LOCK TABLE cash_advances IN ACCESS EXCLUSIVE MODE", { transaction });
    const [rows] = await query.sequelize.query("SELECT 1 FROM cash_advances LIMIT 1", { transaction });
    if (rows.length) throw new Error("Back up and reconcile existing cash advances before removing the table.");
    await query.removeColumn("payslip_items", "cash_advance_id", { transaction });
    await query.dropTable("cash_advances", { transaction });
  });
}

export async function down(query: QueryInterface) {
  await query.sequelize.transaction(async (transaction) => {
    await query.createTable("cash_advances", {
      id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
      employee_id: {
        type: DataTypes.INTEGER, allowNull: false,
        references: { model: "employees", key: "id" }, onDelete: "RESTRICT",
      },
      date: { type: DataTypes.DATEONLY, allowNull: false },
      amount: { type: DataTypes.DECIMAL(12, 2), allowNull: false },
      note: { type: DataTypes.STRING, allowNull: true },
    }, { transaction });
    await query.addColumn("payslip_items", "cash_advance_id", {
      type: DataTypes.INTEGER, allowNull: true,
      references: { model: "cash_advances", key: "id" }, onDelete: "RESTRICT",
    }, { transaction });
  });
}
