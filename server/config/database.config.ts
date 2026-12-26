import pg from "pg";
import { Sequelize } from "sequelize";

const url = process.env.PAYROLL_DATABASE_URL;
if (process.env.VERCEL === "1" && !url) {
  throw new Error("PAYROLL_DATABASE_URL is required on Vercel");
}

// URI sslmode options can override pg's certificate verification settings.
export const database = url ? new Sequelize(url.split("?")[0], {
  dialect: "postgres",
  // Vercel needs a static import to bundle Sequelize's dynamically loaded driver.
  dialectModule: pg,
  dialectOptions: { ssl: { rejectUnauthorized: true } },
  pool: { max: 2, min: 0, idle: 10000 },
  logging: false,
  define: { timestamps: false, underscored: true },
}) : new Sequelize({
  dialect: "postgres",
  dialectModule: pg,
  host: process.env.POSTGRES_HOST ?? "localhost",
  port: Number(process.env.POSTGRES_PORT ?? 5432),
  database: process.env.POSTGRES_DB,
  username: process.env.POSTGRES_USER,
  password: process.env.POSTGRES_PASSWORD,
  logging: false,
  define: { timestamps: false, underscored: true },
});
