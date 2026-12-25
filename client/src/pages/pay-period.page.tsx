import { useState } from "react";
import { useParams } from "react-router-dom";
import { ActionForm, ErrorMessage, Field, peso, useAction, useLoad } from "../components/ui.component";
import { api, type CashAdvance, type Employee, type PeriodDetail, type Payslip } from "../services/api.service";

function PayslipCard({ slip, detail }: { slip: Payslip; detail: PeriodDetail }) {
  const items = detail.items.filter((item) => item.employeeId === slip.employeeId);
  const lines: [string, number][] = [
    [`Basic pay (${slip.days} days)`, slip.basicPay],
    [`Late (${slip.lateMinutes} min)`, -slip.lateDeduction],
    [`Overtime (${slip.otMinutes / 60} hr)`, slip.otPay],
    ["Holiday premium", slip.holidayPay],
    ...items.map((item): [string, number] => [
      item.description ? `${item.category}: ${item.description}` : item.category,
      item.type === "allowance" ? item.amount : -item.amount,
    ]),
  ];
  return (
    <article className="payslip">
      <h3>{slip.name} ({slip.employeeNo})</h3>
      <p>{detail.period.startDate} to {detail.period.endDate} · Daily rate {peso(slip.dailyRate)} · Absences {slip.absences}</p>
      <table>
        <tbody>
          {lines.map(([label, amount], index) => <tr key={index}><td>{label}</td><td>{peso(amount)}</td></tr>)}
          <tr><th>Net pay</th><th>{peso(slip.netPay)}</th></tr>
        </tbody>
      </table>
    </article>
  );
}

export function PayPeriodPage() {
  const { id } = useParams();
  const detail = useLoad<PeriodDetail>(`/pay-periods/${id}`);
  const employees = useLoad<Employee[]>("/employees");
  const advances = useLoad<CashAdvance[]>("/cash-advances");
  const action = useAction();
  const [employeeId, setEmployeeId] = useState("");
  const data = detail.data;

  const reload = () => { detail.reload(); advances.reload(); };
  const nameOf = (value: number) => {
    const employee = employees.data?.find((item) => item.id === value);
    return employee ? `${employee.firstName} ${employee.lastName}` : "";
  };

  if (!data) return detail.error ? <ErrorMessage>{detail.error}</ErrorMessage> : <p role="status">Loading payroll…</p>;
  const draft = data.period.status === "draft";
  const chosen = Number(employeeId || employees.data?.[0]?.id);

  return (
    <>
      <div className="no-print">
        <h1>Cutoff {data.period.startDate} to {data.period.endDate}</h1>
        <p className="hint">
          {draft ? "Draft: figures update as attendance and items change." : "Finalized: these figures are locked."}
        </p>
        <ErrorMessage>{detail.error || action.error || employees.error || advances.error}</ErrorMessage>
        <div className="heading">
          <strong className="total">{peso(data.total)}</strong>
          <span>{data.slips.length} payslips · <span className={`badge ${data.period.status}`}>{data.period.status}</span></span>
        </div>
        <div className="actions">
          {draft ? (
            <button
              type="button"
              disabled={action.busy || !data.slips.length}
              onClick={() => window.confirm(`Finalize ${data.slips.length} payslips totalling ${peso(data.total)}? This cannot be undone.`)
                && action.run(async () => { await api(`/pay-periods/${id}/finalize`, "POST"); reload(); })}
            >
              Finalize cutoff
            </button>
          ) : (
            <>
              <a className="button" href={`/api/pay-periods/${id}/export`}>Download GCash CSV</a>
              <button type="button" className="secondary" onClick={() => window.print()}>Print payslips</button>
            </>
          )}
          <button type="button" className="secondary" onClick={reload}>Refresh</button>
        </div>

        <section className="card table-wrap">
          <table>
            <thead>
              <tr>
                <th>Employee</th><th>Days</th><th>Basic</th><th>Late</th><th>OT</th>
                <th>Holiday</th><th>Allowances</th><th>Deductions</th><th>Net pay</th>
              </tr>
            </thead>
            <tbody>
              {data.slips.map((slip) => (
                <tr key={slip.employeeId}>
                  <td>{slip.name}</td><td>{slip.days}</td><td>{peso(slip.basicPay)}</td>
                  <td>{peso(slip.lateDeduction)}</td><td>{peso(slip.otPay)}</td><td>{peso(slip.holidayPay)}</td>
                  <td>{peso(slip.allowances)}</td><td>{peso(slip.deductions)}</td>
                  <td><strong>{peso(slip.netPay)}</strong></td>
                </tr>
              ))}
              {!data.slips.length && <tr><td colSpan={9}>Record attendance within these dates to see payslips.</td></tr>}
            </tbody>
            <tfoot><tr><th colSpan={8}>Total payroll</th><th>{peso(data.total)}</th></tr></tfoot>
          </table>
        </section>

        <section className="card table-wrap">
          <h2>Allowances and deductions</h2>
          {draft && (
            <ActionForm
              submitLabel="Add item"
              onSubmit={async (values, form) => {
                await api(`/pay-periods/${id}/items`, "POST", {
                  ...values,
                  employeeId: chosen,
                  amount: Number(values.amount),
                  cashAdvanceId: values.cashAdvanceId ? Number(values.cashAdvanceId) : null,
                });
                form.reset();
                reload();
              }}
            >
              <Field label="Employee">
                <select value={chosen || ""} onChange={(event) => setEmployeeId(event.target.value)}>
                  {employees.data?.map((item) => <option key={item.id} value={item.id}>{nameOf(item.id)}</option>)}
                </select>
              </Field>
              <Field label="Type">
                <select name="type" defaultValue="deduction">
                  <option value="deduction">Deduction</option>
                  <option value="allowance">Allowance</option>
                </select>
              </Field>
              <Field label="Category">
                <input name="category" list="categories" maxLength={50} required />
              </Field>
              <datalist id="categories">
                {["Cash advance", "Store purchase", "SSS", "PhilHealth", "Pag-IBIG", "13th month", "Reimbursement", "Other"]
                  .map((value) => <option key={value} value={value} />)}
              </datalist>
              <Field label="Description"><input name="description" maxLength={255} /></Field>
              <Field label="Amount"><input name="amount" type="number" min="0.01" step="0.01" required /></Field>
              <Field label="Repays cash advance">
                <select name="cashAdvanceId" key={chosen}>
                  <option value="">No</option>
                  {advances.data?.filter((item) => item.employeeId === chosen && item.balance > 0).map((item) => (
                    <option key={item.id} value={item.id}>{item.date}: {peso(item.balance)} left</option>
                  ))}
                </select>
              </Field>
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
                        onClick={() => action.run(async () => { await api(`/pay-items/${item.id}`, "DELETE"); reload(); })}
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
        <h2>Payslips</h2>
      </div>
      <div className="payslips">
        {data.slips.map((slip) => <PayslipCard key={slip.employeeId} slip={slip} detail={data} />)}
      </div>
    </>
  );
}
