import type { ApiEvent } from "../middleware/handle.middleware.js";
import * as payroll from "../services/payroll.service.js";

export const getSettings = () => payroll.getSettings();
export const saveSettings = ({ body }: ApiEvent) => payroll.saveSettings(body);
export const listPeriods = () => payroll.listPeriods();
export const createPeriod = ({ body }: ApiEvent) => payroll.createPeriod(body.startDate, body.payDate);
export const getPeriod = ({ params }: ApiEvent) => payroll.getPeriod(params.id);
export const finalizePeriod = ({ params, userId }: ApiEvent) => payroll.finalizePeriod(params.id, userId!);
export const addItem = ({ params, body }: ApiEvent) => payroll.addItem(params.id, body);
export const deleteItem = ({ params }: ApiEvent) => payroll.deleteItem(params.id);
export const listAdvances = () => payroll.listAdvances();
export const createAdvance = ({ body }: ApiEvent) => payroll.createAdvance(body);

export async function exportPeriod({ params, response }: ApiEvent) {
  const file = await payroll.exportPeriod(params.id);
  response.attachment(file.fileName).type("text/csv").send(file.content);
}
