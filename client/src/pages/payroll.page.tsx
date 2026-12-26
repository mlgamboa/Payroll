import { Link, useNavigate } from "react-router-dom";
import { ActionForm, ErrorMessage, Field, peso, todayDate, useLoad } from "../components/ui.component";
import { api, type CashAdvance, type Employee, type PayPeriod } from "../services/api.service";

export function PayrollPage() {
  const periods = useLoad<PayPeriod[]>("/pay-periods");
  const advances = useLoad<CashAdvance[]>("/cash-advances");
  const employees = useLoad<Employee[]>("/employees");
  const navigate = useNavigate();
  const nameOf = (id: number) => {
    const employee = employees.data?.find((item) => item.id === id);
    return employee ? `${employee.firstName} ${employee.lastName}` : "";
  };

  return (
    <>
      <h1>Payroll</h1>
      <ErrorMessage>{periods.error || advances.error || employees.error}</ErrorMessage>

      <section className="card">
        <h2>New cutoff</h2>
        <ActionForm
          submitLabel="Create cutoff"
          onSubmit={async (values) => {
            const period = await api<PayPeriod>("/pay-periods", "POST", {
              startDate: `${values.month}-${values.half}`,
              payDate: values.payDate || null,
            });
            navigate(`/payroll/${period.id}`);
          }}
        >
          <Field label="Starting month"><input name="month" type="month" defaultValue={todayDate().slice(0, 7)} required /></Field>
          <Field label="Cutoff">
            <select name="half">
              <option value="11">11th to 25th</option>
              <option value="26">26th to 10th of next month</option>
            </select>
          </Field>
          <Field label="Pay date (optional)"><input name="payDate" type="date" /></Field>
        </ActionForm>
      </section>

      <section className="card table-wrap">
        <h2>Cutoffs</h2>
        <table>
          <thead><tr><th>Period</th><th>Pay date</th><th>Status</th><th /></tr></thead>
          <tbody>
            {periods.data?.map((item) => (
              <tr key={item.id}>
                <td>{item.startDate} to {item.endDate}</td>
                <td>{item.payDate ?? "—"}</td>
                <td><span className={`badge ${item.status}`}>{item.status}</span></td>
                <td><Link to={`/payroll/${item.id}`}>Open</Link></td>
              </tr>
            ))}
            {periods.data?.length === 0 && <tr><td colSpan={4}>No cutoffs yet.</td></tr>}
          </tbody>
        </table>
      </section>

      <section className="card table-wrap">
        <h2>Cash advances</h2>
        <p className="hint">Record repayments as deductions inside a cutoff.</p>
        <ActionForm
          submitLabel="Record advance"
          onSubmit={async (values, form) => {
            await api("/cash-advances", "POST", {
              ...values,
              employeeId: Number(values.employeeId),
              amount: Number(values.amount),
            });
            form.reset();
            advances.reload();
          }}
        >
          <Field label="Employee">
            <select name="employeeId" required>
              {employees.data?.map((item) => <option key={item.id} value={item.id}>{nameOf(item.id)}</option>)}
            </select>
          </Field>
          <Field label="Date"><input name="date" type="date" defaultValue={todayDate()} required /></Field>
          <Field label="Amount"><input name="amount" type="number" min="0.01" step="0.01" required /></Field>
          <Field label="Note"><input name="note" maxLength={255} /></Field>
        </ActionForm>
        <table>
          <thead><tr><th>Employee</th><th>Date</th><th>Amount</th><th>Balance</th><th>Note</th></tr></thead>
          <tbody>
            {advances.data?.map((item) => (
              <tr key={item.id}>
                <td>{nameOf(item.employeeId)}</td><td>{item.date}</td>
                <td>{peso(item.amount)}</td><td>{peso(item.balance)}</td><td>{item.note}</td>
              </tr>
            ))}
            {advances.data?.length === 0 && <tr><td colSpan={5}>No cash advances.</td></tr>}
          </tbody>
        </table>
      </section>
    </>
  );
}
