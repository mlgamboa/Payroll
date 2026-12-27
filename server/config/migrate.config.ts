import { SequelizeStorage, Umzug } from "umzug";
import { database } from "./database.config.js";
import * as initial from "./migrations/001-initial.migration.js";
import * as payouts from "./migrations/002-payouts.migration.js";
import * as employeeEmail from "./migrations/003-employee-email.migration.js";
import * as removeAdvances from "./migrations/004-remove-cash-advances.migration.js";

export async function migrate() {
  await new Umzug({
    migrations: [
      { name: "001-initial", up: () => initial.up(database.getQueryInterface()) },
      { name: "002-payouts", up: () => payouts.up(database.getQueryInterface()) },
      { name: "003-employee-email", up: () => employeeEmail.up(database.getQueryInterface()) },
      { name: "004-remove-cash-advances", up: () => removeAdvances.up(database.getQueryInterface()) },
    ],
    storage: new SequelizeStorage({ sequelize: database }),
    logger: undefined,
  }).up();
}
