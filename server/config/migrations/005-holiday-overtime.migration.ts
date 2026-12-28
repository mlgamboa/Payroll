import type { QueryInterface } from "sequelize";

// Holiday overtime is paid at the holiday multiplier times this premium: 1.3 × 1.3 = 1.69, 2 × 1.3 = 2.6.
export async function up(query: QueryInterface) {
  await query.sequelize.query("INSERT INTO settings (key, value) VALUES ('holiday_ot_multiplier', 1.3)");
}

export async function down(query: QueryInterface) {
  await query.sequelize.query("DELETE FROM settings WHERE key = 'holiday_ot_multiplier'");
}
