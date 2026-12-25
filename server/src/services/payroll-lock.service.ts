import { Op, type Transaction } from "sequelize";
import { database } from "../../config/database.config.js";
import { PayPeriod } from "../../config/models/payroll.model.js";
import { HttpError } from "../middleware/error.middleware.js";

// Serialises writes that could change a payslip while a cutoff is being finalized.
export function withPayrollLock<T>(work: (transaction: Transaction) => Promise<T>) {
  return database.transaction(async (transaction) => {
    await database.query("SELECT pg_advisory_xact_lock(1)", { transaction });
    return work(transaction);
  });
}

export async function assertOpenDate(date: string, transaction: Transaction) {
  const finalized = await PayPeriod.findOne({
    where: { status: "finalized", startDate: { [Op.lte]: date }, endDate: { [Op.gte]: date } },
    transaction,
  });
  if (finalized) throw new HttpError(409, "That date belongs to a finalized cutoff");
}

export const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila" }).format(new Date());
