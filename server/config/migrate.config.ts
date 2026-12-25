import { SequelizeStorage, Umzug } from "umzug";
import { database } from "./database.config.js";
import * as initial from "./migrations/001-initial.migration.js";

export async function migrate() {
  await new Umzug({
    migrations: [{ name: "001-initial", up: () => initial.up(database.getQueryInterface()) }],
    storage: new SequelizeStorage({ sequelize: database }),
    logger: undefined,
  }).up();
}
