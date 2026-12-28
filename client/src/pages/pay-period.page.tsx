import { useState } from "react";
import { useParams } from "react-router-dom";
import { ActionForm, ErrorMessage, Field, peso, useAction, useLoad } from "../components/ui.component";
import { api, type Employee, type PeriodDetail, type Payslip } from "../services/api.service";

type Payment = "salary" | "allowance" | "combined";

function PayslipCard({ slip, detail, payment }: { slip: Payslip; detail: PeriodDetail; payment: Payment }) {
  const allowance = payment === "allowance";
  const amount = allowance ? slip.allowancePay : payment === "salary" ? slip.salaryPay : slip.netPay;
  const date = allowance ? detail.period.allowanceDate : detail.period.payDate;
  const items = detail.items.filter((item) => item.employeeId === slip.employeeId &&
    (payment === "combined" || item.type === (allowance ? "allowance" : "deduction")));
  const lines: [string, number | string][] = [];
  if (!allowance) {
    lines.push([`Basic pay (${slip.days} days)`, slip.basicPay]);
    if (slip.leaveDays) lines.push([`Paid leave (${slip.leaveDays} days)`, slip.leavePay]);
    if (slip.lateMinutes) lines.push([`Late (${slip.lateMinutes} min)`, slip.lateDeduction ? -slip.lateDeduction : "exempt"]);
    if (slip.holidayPay) lines.push(["Holiday premium", slip.holidayPay]);
  }
  if (payment !== "salary" && slip.otPay) lines.push([`Overtime (${slip.otMinutes / 60} hr)`, slip.otPay]);
  for (const item of items) {
    lines.push([
      item.description ? `${item.category}: ${item.description}` : item.category,
      item.type === "allowance" ? item.amount : -item.amount,
    ]);
  }
  return (
    <article className="payslip">
      <h3>{slip.name} ({slip.employeeNo})</h3>
      <strong>{allowance ? "Allowance slip" : "Payslip"} {date}</strong>
      <p>{detail.period.startDate} to {detail.period.endDate} · Daily rate {peso(slip.dailyRate)} · Absences {slip.absences}</p>
      <table>
        <tbody>
          {lines.map(([label, amount], index) => (
            <tr key={index}><td>{label}</td><td>{typeof amount === "string" ? amount : peso(amount)}</td></tr>
          ))}
          <tr><th>{allowance ? "Net allowance" : "Net pay"}</th><th>{peso(amount)}</th></tr>
        </tbody>
      </table>
    </article>
  );
}

export function PayPeriodPage() {
  const { id } = useParams();
  const detail = useLoad<PeriodDetail>(`/pay-periods/${id}`);
  const employees = useLoad<Employee[]>("/employees");
  const action = useAction();
  const [employeeId, setEmployeeId] = useState("");
  const [type, setType] = useState<"allowance" | "deduction">("deduction");
  const [showAllowance, setShowAllowance] = useState(false);
  const data = detail.data;

  const reload = detail.reload;
  const nameOf = (value: number) => {
    const employee = employees.data?.find((item) => item.id === value);
    return employee ? `${employee.firstName} ${employee.lastName}` : "";
  };

  if (!data) return detail.error ? <ErrorMessage>{detail.error}</ErrorMessage> : <p role="status">Loading payroll…</p>;
  const draft = data.period.status === "draft";
  const split = !!data.period.allowanceDate;
  const payment = !split ? "combined" : showAllowance ? "allowance" : "salary";
  const chosen = Number(employeeId || employees.data?.[0]?.id);

  return (
    <>
      <div className="no-print">
        <h1>Pay period {data.period.startDate} to {data.period.endDate}</h1>
        <p className="hint">
          {draft ? "Draft: figures update as attendance and items change." : "Finalized: these figures are locked."}
        </p>
        <ErrorMessage>{detail.error || action.error || employees.error}</ErrorMessage>
        <div className="heading">
          <strong className="total">Total {peso(data.total)}</strong>
          <span>{data.slips.length} payslips · <span className={`badge ${data.period.status}`}>{data.period.status}</span></span>
        </div>
        {split && <p>
          Salary · {data.period.payDate}: <strong>{peso(data.salaryTotal)}</strong>
          {" · "}Allowances including OT · {data.period.allowanceDate}: <strong>{peso(data.allowanceTotal)}</strong>
        </p>}
        <div className="actions">
          {draft ? (
            <button
              type="button"
              disabled={action.busy || !data.slips.length}
              onClick={() => window.confirm(`Finalize ${data.slips.length} payslips totalling ${peso(data.total)}? This cannot be undone.`)
                && action.run(async () => { await api(`/pay-periods/${id}/finalize`, "POST"); reload(); })}
            >
              Finalize pay period
            </button>
          ) : (
            <>
              {split ? <>
                <a className="button" href={`/api/pay-periods/${id}/export?payout=salary`}>Salary CSV</a>
                <a className="button" href={`/api/pay-periods/${id}/export?payout=allowance`}>Allowance CSV</a>
              </> : <a className="button" href={`/api/pay-periods/${id}/export`}>Download payout CSV</a>}
            </>
          )}
          <button type="button" className="secondary" onClick={reload}>Refresh</button>
        </div>

        <section className="card table-wrap">
          <table>
            <thead>
              <tr>
                <th>Employee</th><th>Days</th><th>Basic</th><th>Leave</th><th>Late</th><th>OT</th>
                <th>Holiday</th><th>Allowances</th><th>Deductions</th>
                {split && <><th>Net salary</th><th>Allowance + OT</th></>}<th>Total pay</th>
              </tr>
            </thead>
            <tbody>
              {data.slips.map((slip) => (
                <tr key={slip.employeeId}>
                  <td>{slip.name}</td><td>{slip.days}</td><td>{peso(slip.basicPay)}</td><td>{peso(slip.leavePay)}</td>
                  <td>{peso(slip.lateDeduction)}</td><td>{peso(slip.otPay)}</td><td>{peso(slip.holidayPay)}</td>
                  <td>{peso(slip.allowances)}</td><td>{peso(slip.deductions)}</td>
                  {split && <><td>{peso(slip.salaryPay)}</td><td>{peso(slip.allowancePay)}</td></>}
                  <td><strong>{peso(slip.netPay)}</strong></td>
                </tr>
              ))}
              {!data.slips.length && <tr><td colSpan={split ? 12 : 10}>Record attendance within these dates to see payslips.</td></tr>}
            </tbody>
            <tfoot><tr><th colSpan={9}>Total payroll</th>
              {split && <><th>{peso(data.salaryTotal)}</th><th>{peso(data.allowanceTotal)}</th></>}
              <th>{peso(data.total)}</th></tr></tfoot>
          </table>
        </section>

        <section className="card table-wrap">
          <h2>Allowances and deductions</h2>
          {draft && <p className="hint">Enter each allowance as a total for this pay period. Payroll adds overtime from Attendance automatically. Do not enter it again.</p>}
          {draft && (
            <ActionForm
              submitLabel="Add item"
              onSubmit={async (values, form) => {
                await api(`/pay-periods/${id}/items`, "POST", {
                  ...values,
                  employeeId: chosen,
                  type,
                  amount: Number(values.amount),
                });
                // Clear only the entry fields; Employee and Type stay for the next item.
                for (const name of ["category", "description", "amount"]) {
                  (form.elements.namedItem(name) as HTMLInputElement).value = "";
                }
                reload();
              }}
            >
              <Field label="Employee">
                <select value={chosen || ""} onChange={(event) => setEmployeeId(event.target.value)}>
                  {employees.data?.map((item) => <option key={item.id} value={item.id}>{nameOf(item.id)}</option>)}
                </select>
              </Field>
              <Field label="Type">
                <select value={type} onChange={(event) => setType(event.target.value as typeof type)}>
                  <option value="deduction">Deduction</option>
                  <option value="allowance">Allowance</option>
                </select>
              </Field>
              <Field label="Category">
                <input name="category" list="categories" maxLength={50} required />
              </Field>
              <datalist id="categories">
                {["Daily allowance", "Meal", "Transportation", "Incentives", "Store purchase", "SSS", "PhilHealth", "Pag-IBIG", "13th month", "Reimbursement", "Other"]
                  .map((value) => <option key={value} value={value} />)}
              </datalist>
              <Field label="Description"><input name="description" maxLength={255} /></Field>
              <Field label="Amount"><input name="amount" type="number" min="0.01" step="0.01" required /></Field>
            </ActionForm>
          )}
          <table>
            <thead><tr><th>Employee</th><th>Type</th><th>Category</th><th>Description</th><th>Amount</th><th /></tr></thead>
            <tbody>
              {data.items.map((item) => (
                <tr key={item.id}>
                  <td>{nameOf(item.employeeId)}</td><td>{item.type}</td><td>{item.category}</td>
                  <td>{item.description}</td><td>{peso(item.amount)}</td>
                  <td>
                    {draft && (
                      <button
                        type="button"
                        className="secondary"
                        onClick={() => window.confirm(`Remove ${item.category} of ${peso(item.amount)} for ${nameOf(item.employeeId)}?`)
                          && action.run(async () => { await api(`/pay-items/${item.id}`, "DELETE"); reload(); })}
                      >
                        Remove
                      </button>
                    )}
                  </td>
                </tr>
              ))}
              {!data.items.length && <tr><td colSpan={6}>No items.</td></tr>}
            </tbody>
          </table>
        </section>
        <div className="actions">
          {split && <select aria-label="Slip type" value={payment} onChange={(event) => setShowAllowance(event.target.value === "allowance")}>
            <option value="salary">Salary slips · {data.period.payDate}</option>
            <option value="allowance">Allowance slips · {data.period.allowanceDate}</option>
          </select>}
          {!draft && <button type="button" className="secondary" onClick={() => window.print()}>
            {payment === "allowance" ? "Print allowance slips" : "Print payslips"}
          </button>}
        </div>
      </div>
      <div className="payslips">
        {data.slips.map((slip) => <PayslipCard key={slip.employeeId} slip={slip} detail={data} payment={payment} />)}
      </div>
    </>
  );
}
