import assert from "node:assert/strict";
import { once } from "node:events";
import test from "node:test";
import { hash } from "argon2";
import express from "express";
import { database } from "../config/database.config.js";
import { migrate } from "../config/migrate.config.js";
import { Role, User } from "../config/models/auth.model.js";
import { routes } from "../src/routes.js";

test("payroll API", async (t) => {
  assert.ok(!process.env.PAYROLL_DATABASE_URL, "Unset PAYROLL_DATABASE_URL before testing");
  assert.ok(process.env.POSTGRES_DB?.endsWith("_test"), "Use a dedicated *_test database");
  t.after(() => database.close());
  await database.drop({ cascade: true });
  await database.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public');
  await migrate();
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
      gcashNumber: "0900-000-0000", rate: { dailyRate: 620, effectiveFrom: "2026-01-01" },
    });
    const entry = {
      employeeId: employee.id, status: "present", shiftStart: "09:00", shiftEnd: "18:00",
      timeIn: "09:30", timeOut: "19:00", otMinutes: 60,
    };
    await ok("PUT", "/attendance", { date: "2026-12-11", entries: [entry] });
    await ok("PUT", "/attendance", { date: "2026-12-11", entries: [entry] });
    assert.equal((await ok("GET", "/attendance?date=2026-12-11"))[0].lateMinutes, 30);
    await ok("POST", "/holidays", { date: "2026-12-11", name: "Test", type: "regular", multiplier: 2 });

    assert.equal((await call("POST", "/pay-periods", { startDate: "2026-12-12" })).status, 400);
    const period = await ok("POST", "/pay-periods", { startDate: "2026-12-26" });
    assert.equal(period.endDate, "2027-01-10");
    const current = await ok("POST", "/pay-periods", { startDate: "2026-12-11" });
    const path = `/pay-periods/${current.id}`;

    const advance = await ok("POST", "/cash-advances", { employeeId: employee.id, date: "2026-12-01", amount: 500 });
    const repayment = {
      employeeId: employee.id, type: "deduction", category: "Cash advance", amount: 200,
      cashAdvanceId: advance.id,
    };
    assert.equal((await call("POST", `${path}/items`, { ...repayment, amount: 501 })).status, 409);
    await ok("POST", `${path}/items`, repayment);
    assert.equal((await ok("GET", "/cash-advances"))[0].balance, 300);
    assert.equal((await call("GET", `${path}/export`)).status, 409);

    // 620 basic - 38.75 late + 77.50 OT + 620 holiday - 200 advance
    assert.equal((await ok("GET", path)).total, 1078.75);
    await ok("POST", `${path}/finalize`);
    await ok("PUT", `/employees/${employee.id}/`, {
      employeeNo: "T-1", firstName: "=Test", lastName: "Person", departmentId: department.id,
      gcashNumber: "0900-000-0000",
    });
    await ok("POST", `/employees/${employee.id}/rates`, { dailyRate: 900, effectiveFrom: "2026-01-01" });

    const finalized = await ok("GET", path);
    assert.equal(finalized.period.status, "finalized");
    assert.equal(finalized.total, 1078.75);
    assert.equal((await call("PUT", "/attendance", { date: "2026-12-11", entries: [entry] })).status, 409);
    assert.equal((await call("POST", `${path}/items`, repayment)).status, 409);
    assert.equal((await call("POST", `${path}/finalize`)).status, 409);
    assert.match(await ok("GET", `${path}/export`), /"'=Test Person","0900-000-0000","1078.75"/);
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
