import type { QueryInterface, Transaction } from "sequelize";

export async function seedDefaults(queryInterface: QueryInterface, transaction: Transaction) {
  await queryInterface.bulkInsert("roles", [{ name: "admin" }, { name: "staff" }], { transaction });
  await queryInterface.bulkInsert(
    "departments",
    [{ name: "Cake" }, { name: "Kitchen" }, { name: "Cafe" }],
    { transaction },
  );
  await queryInterface.bulkInsert(
    "settings",
    [{ key: "ot_multiplier", value: 1 }, { key: "hours_per_day", value: 8 }],
    { transaction },
  );
}
