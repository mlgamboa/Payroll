import assert from "node:assert/strict";
import { once } from "node:events";
import test from "node:test";
import { hash } from "argon2";
import express from "express";
import { database } from "../config/database.config.js";
import { migrate, rollback } from "../config/migrate.config.js";
import { Role, User } from "../config/models/auth.model.js";
import { routes } from "../src/routes.js";

test("payroll API", async (t) => {
  assert.ok(!process.env.PAYROLL_DATABASE_URL, "Unset PAYROLL_DATABASE_URL before testing");
  assert.ok(process.env.POSTGRES_DB?.endsWith("_test"), "Use a dedicated *_test database");
  t.after(() => database.close());
  await database.drop({ cascade: true });
  await database.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public');
  await migrate();
  await t.test("only rolls back the latest migration and protects employee email", async () => {
    await assert.rejects(rollback("003-employee-email"), /latest applied migration/);
    for (const name of ["008-rate-precision", "007-premium-exempt", "006-paid-leave", "005-holiday-overtime"]) {
      await rollback(name);
    }
    await rollback("004-remove-cash-advances");
    await database.query(`
      INSERT INTO employees (employee_no, first_name, last_name, department_id, email)
      SELECT 'rollback-test', 'Test', 'Employee', id, 'test@example.com' FROM departments LIMIT 1
    `);
    await assert.rejects(rollback("003-employee-email"), /clear employee emails/);
    const columns = await database.getQueryInterface().describeTable("employees");
    assert.ok(columns.email && !columns.gcash_number);
    await database.query("DELETE FROM employees WHERE employee_no = 'rollback-test'");
    await rollback("003-employee-email");
    await rollback("002-payouts");
    await rollback("001-initial");
    await migrate();
    await migrate();
  });
  const role = await Role.findOne({ where: { name: "admin" }, rejectOnEmpty: true });
  await User.create({
    firstName: "Test", lastName: "Admin", userName: "admin",
    passwordHash: await hash("correct-password"), roleId: role.id,
  });

  const server = express().use("/api", routes).listen(0, "127.0.0.1");
  t.after(() => { server.close(); });
  await once(server, "listening");
  const address = server.address();
  assert.ok(address && typeof address !== "string");

  let cookie = "";
  const call = async (method: string, path: string, body?: unknown) => {
    const response = await fetch(`http://127.0.0.1:${address.port}/api${path}`, {
      method,
      headers: { "Content-Type": "application/json", Cookie: cookie },
      body: typeof body === "string" ? body : body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await response.text();
    const json = response.headers.get("content-type")?.includes("json") ? JSON.parse(text) : text;
    return { status: response.status, body: json, headers: response.headers };
  };
  const ok = async (method: string, path: string, body?: unknown) => {
    const result = await call(method, path, body);
    assert.equal(result.status, 200, `${method} ${path}: ${JSON.stringify(result.body)}`);
    return result.body;
  };

  await t.test("protects data and signs in", async () => {
    assert.equal((await call("GET", "/employees")).status, 401);
    assert.equal((await call("POST", "/login", "{")).status, 400);
    assert.equal((await call("POST", "/login", { userName: "admin", password: "wrong" })).status, 401);
    const result = await call("POST", "/login", { userName: "ADMIN", password: "correct-password" });
    assert.equal(result.status, 200);
    const header = result.headers.get("set-cookie") ?? "";
    assert.match(header, /HttpOnly/);
    cookie = header.split(";")[0];
    assert.equal((await ok("GET", "/me")).user.role, "admin");
  });

  await t.test("runs a cutoff from attendance to payout", async () => {
    const [department] = await ok("GET", "/departments");
    const employee = await ok("POST", "/employees", {
      employeeNo: "T-1", firstName: "=Test", lastName: "Person", departmentId: department.id,
      email: " test@example.com ", rate: { dailyRate: 620, effectiveFrom: "2026-01-01" },
    });
    assert.equal(employee.email, "test@example.com");
    assert.equal((await call("PUT", `/employees/${employee.id}`, {
      employeeNo: "T-1", firstName: "=Test", lastName: "Person", departmentId: department.id, email: "invalid",
    })).status, 400);
    const entry = {
      employeeId: employee.id, status: "present", shiftStart: "09:00", shiftEnd: "18:00",
      timeIn: "09:30", timeOut: "19:00", otMinutes: 60,
    };
    for (const [timeIn, timeOut, expected] of [
      ["09:30", "18:30", 30], ["09:30", "17:30", 60], [null, "17:45", 15], ["08:50", "18:05", 0],
    ]) {
      await ok("PUT", "/attendance", { date: "2026-12-11", entries: [{ ...entry, timeIn, timeOut }] });
      assert.equal((await ok("GET", "/attendance?date=2026-12-11"))[0].lateMinutes, expected);
    }
    const night = { ...entry, shiftStart: "22:00", shiftEnd: "06:00", timeIn: "22:15", timeOut: "05:30" };
    await ok("PUT", "/attendance", { date: "2026-12-11", entries: [night] });
    assert.equal((await ok("GET", "/attendance?date=2026-12-11"))[0].lateMinutes, 45);
    await ok("PUT", "/attendance", { date: "2026-12-11", entries: [entry] });
    assert.equal((await ok("GET", "/attendance?date=2026-12-11"))[0].lateMinutes, 30);
    await ok("POST", "/holidays", { date: "2026-12-11", name: "Test", type: "regular", multiplier: 2 });

    assert.equal((await call("POST", "/pay-periods", { startDate: "2026-12-12" })).status, 400);
    const period = await ok("POST", "/pay-periods", { startDate: "2026-12-26" });
    assert.equal(period.endDate, "2027-01-10");
    assert.deepEqual([period.payDate, period.allowanceDate], ["2027-01-15", "2027-01-20"]);
    assert.equal((await call("POST", "/pay-periods", {
      startDate: "2026-12-11", payDate: "2026-12-30", allowanceDate: "2026-12-30",
    })).status, 400);
    const current = await ok("POST", "/pay-periods", { startDate: "2026-12-11" });
    const path = `/pay-periods/${current.id}`;

    const deduction = { employeeId: employee.id, type: "deduction", category: "Store purchase", amount: 200 };
    await ok("POST", `${path}/items`, deduction);
    assert.equal((await call("GET", `${path}/export`)).status, 409);

    const custom = { ...entry, status: "custom", otMinutes: 0, regularMinutes: 390 };
    const attendance = { date: "2026-12-12", entries: [custom] };
    assert.equal((await call("PUT", "/attendance", { ...attendance, entries: [{ ...custom, regularMinutes: 0 }] })).status, 400);
    await ok("PUT", "/attendance", attendance);
    const [saved] = await ok("GET", "/attendance?date=2026-12-12");
    assert.deepEqual([saved.status, saved.regularMinutes, saved.lateMinutes], ["custom", 390, 0]);
    await ok("POST", `${path}/items`, { employeeId: employee.id, type: "allowance", category: "Meal", amount: 100 });
    const leave = { ...entry, status: "leave", timeIn: "10:00", otMinutes: 60 };
    await ok("PUT", "/attendance", { date: "2026-12-13", entries: [leave] });
    const [onLeave] = await ok("GET", "/attendance?date=2026-12-13");
    assert.deepEqual([onLeave.status, onLeave.timeIn, onLeave.lateMinutes, onLeave.otMinutes], ["leave", null, 0, 0]);
    // Salary: 620 + 503.75 + 620 leave - 38.75 + (620 - 38.75) worked holiday premium - 200.
    // Allowance: 100 + 77.50 × 2 × 1.3 holiday OT.
    const draft = await ok("GET", path);
    assert.deepEqual([draft.salaryTotal, draft.allowanceTotal, draft.total], [2086.25, 301.5, 2387.75]);
    assert.deepEqual([draft.slips[0].leaveDays, draft.slips[0].leavePay], [1, 620]);
    await ok("POST", `${path}/finalize`);
    await ok("PUT", `/employees/${employee.id}/`, {
      employeeNo: "T-1", firstName: "=Test", lastName: "Person", departmentId: department.id,
      email: "updated@example.com",
    });
    await ok("POST", `/employees/${employee.id}/rates`, { dailyRate: 900, effectiveFrom: "2026-01-01" });

    const finalized = await ok("GET", path);
    assert.equal(finalized.period.status, "finalized");
    assert.deepEqual([finalized.salaryTotal, finalized.allowanceTotal, finalized.total], [2086.25, 301.5, 2387.75]);
    assert.deepEqual([finalized.slips[0].leaveDays, finalized.slips[0].leavePay], [1, 620]);
    assert.equal(finalized.slips[0].days, 1.8125);
    assert.equal((await call("PUT", "/attendance", { date: "2026-12-11", entries: [entry] })).status, 409);
    assert.equal((await call("POST", `${path}/items`, deduction)).status, 409);
    assert.equal((await call("POST", `${path}/finalize`)).status, 409);
    assert.equal((await call("GET", `${path}/export`)).status, 400);
    assert.match(await ok("GET", `${path}/export?payout=salary`), /"'=Test Person","updated@example\.com","2086\.25"/);
    assert.match(await ok("GET", `${path}/export?payout=allowance`), /"301\.50"/);
  });

  await t.test("saves the holiday overtime multiplier", async () => {
    assert.equal((await ok("GET", "/settings")).holidayOtMultiplier, 1.3);
    await ok("PUT", "/settings", { otMultiplier: 1.25, holidayOtMultiplier: 1.4, hoursPerDay: 8 });
    assert.equal((await ok("GET", "/settings")).holidayOtMultiplier, 1.4);
  });

  await t.test("signs out and limits repeated failures", async () => {
    await ok("POST", "/logout");
    assert.equal((await call("GET", "/me")).status, 401);
    let status = 0;
    for (let attempt = 0; attempt < 6; attempt += 1) {
      status = (await call("POST", "/login", { userName: "admin", password: "wrong" })).status;
    }
    assert.equal(status, 429);
  });
});
