import { useEffect, useState } from "react";
import { ErrorMessage, SearchBox, todayDate, useAction, useLoad } from "../components/ui.component";
import { DatePicker, TimePicker } from "../components/pickers.component";
import { api, type AttendanceRow } from "../services/api.service";
import { missedMinutes } from "../../../server/src/shared/attendance-time";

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
    const recalculate = ["status", "timeIn", "timeOut", "shiftStart", "shiftEnd"].some((key) => key in changes)
      ? { lateMinutes: null } : {};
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
        <DatePicker label="Date" value={date} disabled={action.busy} onChange={(next) => {
          if (!dirty || window.confirm("Discard unsaved attendance changes?")) setDate(next);
        }} />
        <TimePicker showLabel label="Default shift start" disabled={action.busy} value={shift.start} onChange={(start) => setShift({ ...shift, start })} />
        <TimePicker showLabel label="Default shift end" disabled={action.busy} value={shift.end} onChange={(end) => setShift({ ...shift, end })} />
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
      <p className="hint">For Present, late minutes include late arrival plus early departure. Enter a number to override, or clear it for automatic calculation. For Custom, enter regular hours and minutes excluding overtime, before any late deduction.</p>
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
              const automatic = row.status === "present" && (row.shiftStart || shift.start) && (row.shiftEnd || shift.end)
                ? missedMinutes(row.shiftStart || shift.start, row.shiftEnd || shift.end, row.timeIn, row.timeOut)
                : null;
              const time = (key: "shiftStart" | "shiftEnd" | "timeIn" | "timeOut", fallback = "") => (
                <TimePicker
                  label={`${row.name} ${key}`}
                  disabled={off || action.busy}
                  value={row[key] ?? fallback}
                  onChange={(time) => update({ [key]: time || null })}
                />
              );
              return (
                <tr key={row.employeeId}>
                  <td>{row.name}</td>
                  <td>
                    <select
                      aria-label={`${row.name} status`}
                      value={row.status}
                      onChange={(event) => update({ status: event.target.value as AttendanceRow["status"], regularMinutes: null })}
                    >
                      <option value="none">Not recorded</option>
                      <option value="present">Present</option>
                      <option value="half">Half day</option>
                      <option value="custom">Custom</option>
                      <option value="absent">Absent</option>
                    </select>
                    {row.status === "custom" && (
                      <div className="actions">
                        <input type="number" min="0" max="24" placeholder="hr"
                          aria-label={`${row.name} regular hours`}
                          value={row.regularMinutes == null ? "" : Math.floor(row.regularMinutes / 60)}
                          onChange={(event) => update({ regularMinutes: Number(event.target.value) * 60 + (row.regularMinutes ?? 0) % 60 })} />
                        <input type="number" min="0" max="59" placeholder="min"
                          aria-label={`${row.name} regular minutes`}
                          value={row.regularMinutes == null ? "" : row.regularMinutes % 60}
                          onChange={(event) => {
                            const minutes = Number(event.target.value);
                            if (Number.isInteger(minutes) && minutes >= 0 && minutes < 60) {
                              update({ regularMinutes: Math.floor((row.regularMinutes ?? 0) / 60) * 60 + minutes });
                            }
                          }} />
                      </div>
                    )}
                  </td>
                  <td>{time("shiftStart", shift.start)}</td>
                  <td>{time("shiftEnd", shift.end)}</td>
                  <td>{time("timeIn")}</td>
                  <td>{time("timeOut")}</td>
                  <td>
                    <input
                      type="number" min="0" max="1440"
                      aria-label={`${row.name} late minutes`} disabled={off}
                      value={row.lateMinutes ?? automatic ?? ""}
                      onFocus={(event) => event.currentTarget.select()}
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
