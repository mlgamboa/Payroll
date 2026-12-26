import express from "express";
import { rateLimit } from "express-rate-limit";
import * as attendance from "./controllers/attendance.controller.js";
import * as employee from "./controllers/employee.controller.js";
import { currentUser, login, logout } from "./controllers/login.controller.js";
import * as payroll from "./controllers/payroll.controller.js";
import { requireAdmin } from "./middleware/auth.middleware.js";
import { handleError } from "./middleware/error.middleware.js";
import { handle } from "./middleware/handle.middleware.js";
import { validateLogin } from "./middleware/validate-login.middleware.js";
import { validate } from "./middleware/validate.middleware.js";
import * as schema from "./schemas/api.schema.js";

export const routes = express.Router();

const loginLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  skipSuccessfulRequests: true,
  message: { error: "Too many failed sign-ins. Try again in 15 minutes." },
});

const byId = validate({ params: schema.idParams });
const body = (shape: Parameters<typeof validate>[0]["body"]) => validate({ body: shape });
const byIdWith = (shape: Parameters<typeof validate>[0]["body"]) =>
  validate({ params: schema.idParams, body: shape });

routes.use((_request, response, next) => {
  response.set("Cache-Control", "no-store");
  next();
});
routes.use(express.json({ limit: "64kb" }));

routes.get("/health", (_request, response) => {
  response.json({ status: "ok" });
});

routes.post("/login", loginLimit, handle(login, validateLogin));
routes.post("/logout", handle(logout));
routes.get("/me", handle(currentUser, requireAdmin));

routes.get("/departments", handle(employee.listDepartments, requireAdmin));
routes.post("/departments", handle(employee.createDepartment, requireAdmin, body(schema.departmentBody)));
routes.put("/departments/:id", handle(employee.updateDepartment, requireAdmin, byIdWith(schema.departmentBody)));
routes.get("/salary-grades", handle(employee.listGrades, requireAdmin));
routes.post("/salary-grades", handle(employee.createGrade, requireAdmin, body(schema.gradeBody)));
routes.put("/salary-grades/:id", handle(employee.updateGrade, requireAdmin, byIdWith(schema.gradeBody)));
routes.get("/employees", handle(employee.listEmployees, requireAdmin));
routes.post("/employees", handle(employee.createEmployee, requireAdmin, body(schema.newEmployeeBody)));
routes.put("/employees/:id", handle(employee.updateEmployee, requireAdmin, byIdWith(schema.employeeBody)));
routes.post("/employees/:id/rates", handle(employee.saveRate, requireAdmin, byIdWith(schema.rateBody)));

routes.get("/attendance", handle(attendance.getDay, requireAdmin, validate({ query: schema.dateQuery })));
routes.put("/attendance", handle(attendance.saveDay, requireAdmin, body(schema.attendanceBody)));
routes.get("/holidays", handle(attendance.listHolidays, requireAdmin));
routes.post("/holidays", handle(attendance.createHoliday, requireAdmin, body(schema.holidayBody)));
routes.delete("/holidays/:id", handle(attendance.deleteHoliday, requireAdmin, byId));

routes.get("/settings", handle(payroll.getSettings, requireAdmin));
routes.put("/settings", handle(payroll.saveSettings, requireAdmin, body(schema.settingsBody)));
routes.get("/pay-periods", handle(payroll.listPeriods, requireAdmin));
routes.post("/pay-periods", handle(payroll.createPeriod, requireAdmin, body(schema.periodBody)));
routes.get("/pay-periods/:id", handle(payroll.getPeriod, requireAdmin, byId));
routes.post("/pay-periods/:id/finalize", handle(payroll.finalizePeriod, requireAdmin, byId));
routes.get("/pay-periods/:id/export", handle(payroll.exportPeriod, requireAdmin, byId));
routes.post("/pay-periods/:id/items", handle(payroll.addItem, requireAdmin, byIdWith(schema.itemBody)));
routes.delete("/pay-items/:id", handle(payroll.deleteItem, requireAdmin, byId));
routes.get("/cash-advances", handle(payroll.listAdvances, requireAdmin));
routes.post("/cash-advances", handle(payroll.createAdvance, requireAdmin, body(schema.advanceBody)));

routes.use(handleError);
