import { database } from "./database.config.js";
import { migrate } from "./migrate.config.js";

try {
  await migrate();
  console.log("Database is up to date");
} finally {
  await database.close();
}
