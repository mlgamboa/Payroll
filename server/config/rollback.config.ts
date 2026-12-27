import { database } from "./database.config.js";
import { rollback } from "./migrate.config.js";

try {
  const [name, ...extra] = process.argv.slice(2);
  if (!name || extra.length) throw new Error("Usage: npm run db:rollback -- <migration-name>");
  await rollback(name);
  console.log(`Rolled back ${name}`);
} finally {
  await database.close();
}
