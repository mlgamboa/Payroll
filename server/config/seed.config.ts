import { hash } from "argon2";
import { database } from "./database.config.js";
import { Role, User } from "./models/auth.model.js";
import { Department, Employee, EmployeeRate, SalaryGrade } from "./models/employee.model.js";

// Fictional people only; real payroll data must never be committed.
async function seedSampleEmployees() {
  if (await Employee.count()) {
    console.log("Employees already exist; skipping sample data");
    return;
  }
  const departments = await Department.findAll({ order: [["id", "ASC"]] });
  const [grade] = await SalaryGrade.findOrCreate({
    where: { grade: "Sample Grade" },
    defaults: { grade: "Sample Grade", dailyRate: 600 },
  });
  for (let number = 1; number <= 20; number += 1) {
    const employee = await Employee.create({
      employeeNo: `SAMPLE-${String(number).padStart(2, "0")}`,
      firstName: "Sample",
      lastName: `Employee ${number}`,
      departmentId: departments[number % departments.length].id,
      hiredDate: "2026-01-01",
      gcashNumber: null,
    });
    await EmployeeRate.create({
      employeeId: employee.id,
      salaryGradeId: grade.id,
      dailyRate: grade.dailyRate,
      effectiveFrom: "2026-01-01",
    });
  }
  console.log("Added 20 sample employees");
}

async function seedAdmin() {
  const userName = process.env.ADMIN_USERNAME?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!userName || !password || password.length < 10) {
    throw new Error("Set ADMIN_USERNAME and an ADMIN_PASSWORD of at least 10 characters in .env");
  }
  if (await User.findOne({ where: { userName } })) {
    console.log("Admin account already exists; password unchanged");
    return;
  }
  const role = await Role.findOne({ where: { name: "admin" }, rejectOnEmpty: true });
  await User.create({
    firstName: "System",
    lastName: "Admin",
    userName,
    passwordHash: await hash(password),
    roleId: role.id,
  });
  console.log("Admin account created");
}

try {
  await seedAdmin();
  if (process.argv.includes("--sample")) await seedSampleEmployees();
} finally {
  await database.close();
}
