import { SequelizeStorage, Umzug } from "umzug";
import { database } from "./database.config.js";
import * as initial from "./migrations/001-initial.migration.js";
import * as payouts from "./migrations/002-payouts.migration.js";
import * as employeeEmail from "./migrations/003-employee-email.migration.js";
import * as removeAdvances from "./migrations/004-remove-cash-advances.migration.js";

function migrator() {
  const query = database.getQueryInterface();
  return new Umzug({
    migrations: [
      { name: "001-initial", ...initial },
      { name: "002-payouts", ...payouts },
      { name: "003-employee-email", ...employeeEmail },
      { name: "004-remove-cash-advances", ...removeAdvances },
    ].map(({ name, up, down }) => ({
      name, up: () => up(query), down: () => down(query),
    })),
    storage: new SequelizeStorage({ sequelize: database }),
    logger: undefined,
  });
}

export async function migrate() {
  await migrator().up();
}

export async function rollback(name: string) {
  const runner = migrator();
  const latest = (await runner.executed()).at(-1);
  if (!latest || latest.name !== name) {
    throw new Error(`Expected the latest applied migration: ${latest?.name ?? "none"}`);
  }
  await runner.down({ migrations: [name] });
}
