import { SequelizeStorage, Umzug } from "umzug";
import { database } from "./database.config.js";
import * as initial from "./migrations/001-initial.migration.js";
import * as payouts from "./migrations/002-payouts.migration.js";
import * as employeeEmail from "./migrations/003-employee-email.migration.js";
import * as removeAdvances from "./migrations/004-remove-cash-advances.migration.js";
import * as holidayOvertime from "./migrations/005-holiday-overtime.migration.js";
import * as paidLeave from "./migrations/006-paid-leave.migration.js";
import * as premiumExempt from "./migrations/007-premium-exempt.migration.js";
import * as ratePrecision from "./migrations/008-rate-precision.migration.js";

function migrator() {
  const query = database.getQueryInterface();
  return new Umzug({
    migrations: [
      { name: "001-initial", ...initial },
      { name: "002-payouts", ...payouts },
      { name: "003-employee-email", ...employeeEmail },
      { name: "004-remove-cash-advances", ...removeAdvances },
      { name: "005-holiday-overtime", ...holidayOvertime },
      { name: "006-paid-leave", ...paidLeave },
      { name: "007-premium-exempt", ...premiumExempt },
      { name: "008-rate-precision", ...ratePrecision },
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
