import type { ApiEvent } from "../middleware/handle.middleware.js";
import * as employees from "../services/employee.service.js";

export const listDepartments = () => employees.listDepartments();
export const createDepartment = ({ body }: ApiEvent) => employees.saveDepartment(body);
export const updateDepartment = ({ params, body }: ApiEvent) => employees.saveDepartment(body, params.id);
export const listGrades = () => employees.listGrades();
export const createGrade = ({ body }: ApiEvent) => employees.saveGrade(body);
export const updateGrade = ({ params, body }: ApiEvent) => employees.saveGrade(body, params.id);
export const listEmployees = () => employees.listEmployees();
export const createEmployee = ({ body }: ApiEvent) => employees.createEmployee(body);
export const updateEmployee = ({ params, body }: ApiEvent) => employees.updateEmployee(params.id, body);
export const saveRate = ({ params, body }: ApiEvent) => employees.saveRate(params.id, body);
