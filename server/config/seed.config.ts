import { hash } from "argon2";
import { database } from "./database.config.js";
import { Role, User } from "./models/auth.model.js";
import { Department, Employee, EmployeeRate, SalaryGrade } from "./models/employee.model.js";

async function seedSalaryGrades() {
  const grades = [
    { grade: "Grade 1", dailyRate: 610 },
    { grade: "Grade 2", dailyRate: 695 },
    { grade: "Grade 3", dailyRate: 700 },
  ];
  let added = 0;
  await database.transaction(async (transaction) => {
    for (const defaults of grades) {
      const [, created] = await SalaryGrade.findOrCreate({ where: { grade: defaults.grade }, defaults, transaction });
      if (created) added++;
    }
  });
  console.log(`Added ${added} salary grades; existing rates unchanged`);
}

// Fictional people only; real payroll data must never be committed.
async function seedSampleEmployees() {
  const departments = await Department.findAll({ order: [["id", "ASC"]] });
  if (!departments.length) throw new Error("Sample employees require at least one department");
  const [grade] = await SalaryGrade.findOrCreate({
    where: { grade: "Sample Grade" },
    defaults: { grade: "Sample Grade", dailyRate: 600 },
  });
  const effectiveFrom = "2026-01-01";
  let added = 0;
  await database.transaction(async (transaction) => {
    for (let number = 1; number <= 20; number += 1) {
      const employeeNo = `SAMPLE-${String(number).padStart(2, "0")}`;
      const lastName = `Employee ${number}`;
      const [employee, created] = await Employee.findOrCreate({
        where: { employeeNo },
        defaults: {
          employeeNo, firstName: "Sample", lastName,
          departmentId: departments[number % departments.length].id,
          hiredDate: effectiveFrom, email: null,
        },
        transaction,
      });
      if (created) added++;
      if (employee.firstName !== "Sample" || employee.lastName !== lastName) continue;
      await EmployeeRate.findOrCreate({
        where: { employeeId: employee.id, effectiveFrom },
        defaults: { employeeId: employee.id, effectiveFrom, salaryGradeId: grade.id, dailyRate: grade.dailyRate },
        transaction,
      });
    }
  });
  console.log(`Added ${added} sample employees`);
}

async function seedAdmin() {
  const userName = process.env.ADMIN_USERNAME?.trim().toLowerCase();
  if (!userName) throw new Error("Set ADMIN_USERNAME in .env");
  if (await User.findOne({ where: { userName } })) {
    console.log("Admin account already exists; password unchanged");
    return;
  }
  const password = process.env.ADMIN_PASSWORD;
  if (!password || password.length < 10) {
    throw new Error("Set ADMIN_PASSWORD of at least 10 characters to create the admin account");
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
  await seedSalaryGrades();
  if (process.argv.includes("--sample")) await seedSampleEmployees();
} finally {
  await database.close();
}
