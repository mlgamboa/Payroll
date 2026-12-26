import type { ApiEvent } from "../middleware/handle.middleware.js";
import * as attendance from "../services/attendance.service.js";

export const getDay = ({ query }: ApiEvent) => attendance.getDay(query.date);
export const saveDay = ({ body }: ApiEvent) => attendance.saveDay(body.date, body.entries);
export const listHolidays = () => attendance.listHolidays();
export const createHoliday = ({ body }: ApiEvent) => attendance.createHoliday(body);
export const deleteHoliday = ({ params }: ApiEvent) => attendance.deleteHoliday(params.id);
