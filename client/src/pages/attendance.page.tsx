import { useEffect, useState } from "react";
import { ErrorMessage, Field, SearchBox, todayDate, useAction, useLoad } from "../components/ui.component";
import { api, type AttendanceRow } from "../services/api.service";

export function AttendancePage() {
  const [date, setDate] = useState(todayDate);
  return <Day key={date} date={date} setDate={setDate} />;
}

function Day({ date, setDate }: { date: string; setDate: (value: string) => void }) {
  const [query, setQuery] = useState("");
  const [shift, setShift] = useState({ start: "09:00", end: "18:00" });
  const [rows, setRows] = useState<AttendanceRow[]>([]);
  const [saved, setSaved] = useState(false);
  const { data, error, reload } = useLoad<AttendanceRow[]>(`/attendance?date=${date}`);
  const action = useAction();
  const visible = rows.filter((row) => row.name.toLowerCase().includes(query.trim().toLowerCase()));
  const dirty = rows !== data && !!rows.length && !saved;

  useEffect(() => setRows(data ?? []), [data]);

  function change(employeeId: number, changes: Partial<AttendanceRow>) {
    setSaved(false);
    // Editing the status or a time returns lateness to automatic calculation.
    const recalculate = "status" in changes || "timeIn" in changes || "shiftStart" in changes ? { lateMinutes: null } : {};
    setRows((current) =>
      current.map((row) => (row.employeeId === employeeId ? { ...row, ...recalculate, ...changes } : row)),
    );
  }

  async function save() {
    const entries = rows.map(({ name: _name, ...row }) => ({
      ...row,
      shiftStart: row.shiftStart || shift.start,
      shiftEnd: row.shiftEnd || shift.end,
      lateMinutes: row.lateMinutes ?? undefined,
    }));
    if (await action.run(() => api("/attendance", "PUT", { date, entries }))) {
      setSaved(true);
      reload();
    }
  }

  return (
    <>
      <h1>Attendance</h1>
      <fieldset disabled={action.busy}>
      <section className="card toolbar">
        <Field label="Date"><input type="date" value={date} onChange={(event) => {
          if (event.target.value && (!dirty || window.confirm("Discard unsaved attendance changes?"))) setDate(event.target.value);
        }} /></Field>
        <Field label="Default shift start">
          <input type="time" value={shift.start} onChange={(event) => setShift({ ...shift, start: event.target.value })} />
        </Field>
        <Field label="Default shift end">
          <input type="time" value={shift.end} onChange={(event) => setShift({ ...shift, end: event.target.value })} />
        </Field>
        <button
          type="button"
          className="secondary"
          disabled={!!query.trim() || !rows.some((row) => row.status === "none")}
          onClick={() => {
            setSaved(false);
            setRows(rows.map((row) => (row.status === "none" ? { ...row, status: "present" } : row)));
          }}
        >
          Mark unrecorded as present
        </button>
      </section>
      <p className="hint">Leave time in blank when the employee was on time. Leave late blank to calculate it.</p>
      <div className="toolbar">
        <SearchBox label="Find employee" value={query} onChange={setQuery} />
        <span>{rows.filter((row) => row.status !== "none").length} of {rows.length} recorded</span>
        {query.trim() && <button className="secondary" onClick={() => setQuery("")}>Show all</button>}
      </div>
      <ErrorMessage>{error || action.error}</ErrorMessage>
      <section className="card table-wrap attendance">
        <table>
          <thead>
            <tr>
              <th>Employee</th><th>Status</th><th>Shift start</th><th>Shift end</th>
              <th>Time in</th><th>Time out</th><th>Late (min)</th><th>OT (hours)</th><th>Remarks</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((row) => {
              const update = (changes: Partial<AttendanceRow>) => change(row.employeeId, changes);
              const off = row.status === "none" || row.status === "absent";
              const time = (key: "shiftStart" | "shiftEnd" | "timeIn" | "timeOut", fallback = "") => (
                <input
                  type="time"
                  aria-label={`${row.name} ${key}`}
                  disabled={off}
                  value={row[key] ?? fallback}
                  onChange={(event) => update({ [key]: event.target.value || null })}
                />
              );
              return (
                <tr key={row.employeeId}>
                  <td>{row.name}</td>
                  <td>
                    <select
                      aria-label={`${row.name} status`}
                      value={row.status}
                      onChange={(event) => update({ status: event.target.value as AttendanceRow["status"] })}
                    >
                      <option value="none">Not recorded</option>
                      <option value="present">Present</option>
                      <option value="half">Half day</option>
                      <option value="absent">Absent</option>
                    </select>
                  </td>
                  <td>{time("shiftStart", shift.start)}</td>
                  <td>{time("shiftEnd", shift.end)}</td>
                  <td>{time("timeIn")}</td>
                  <td>{time("timeOut")}</td>
                  <td>
                    <input
                      type="number" min="0" max="1440" placeholder="auto"
                      aria-label={`${row.name} late minutes`} disabled={off}
                      value={row.lateMinutes ?? ""}
                      onChange={(event) => update({ lateMinutes: event.target.value === "" ? null : Number(event.target.value) })}
                    />
                  </td>
                  <td>
                    <input
                      type="number" min="0" max="24" step="0.25"
                      aria-label={`${row.name} overtime hours`} disabled={off}
                      value={row.otMinutes / 60}
                      onChange={(event) => update({ otMinutes: Math.round(Number(event.target.value) * 60) })}
                    />
                  </td>
                  <td>
                    <input
                      aria-label={`${row.name} remarks`} maxLength={255} disabled={row.status === "none"}
                      value={row.remarks ?? ""}
                      onChange={(event) => update({ remarks: event.target.value })}
                    />
                  </td>
                </tr>
              );
            })}
            {data?.length === 0 && <tr><td colSpan={9}>Add employees first.</td></tr>}
            {!!rows.length && !visible.length && <tr><td colSpan={9}>No matching employees.</td></tr>}
          </tbody>
        </table>
      </section>
      </fieldset>
      <div className="save-bar">
      <button type="button" disabled={action.busy || !rows.length} onClick={save}>{action.busy ? "Saving…" : "Save attendance"}</button>
      {dirty && <span>Unsaved changes</span>}
      {saved && <span className="success" role="status"> Saved</span>}
      </div>
    </>
  );
}
