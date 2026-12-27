import { Link, useNavigate } from "react-router-dom";
import { ActionForm, ErrorMessage, Field, todayDate, useLoad } from "../components/ui.component";
import { DatePicker } from "../components/pickers.component";
import { api, type PayPeriod } from "../services/api.service";

export function PayrollPage() {
  const periods = useLoad<PayPeriod[]>("/pay-periods");
  const navigate = useNavigate();

  return (
    <>
      <h1>Payroll</h1>
      <ErrorMessage>{periods.error}</ErrorMessage>

      <section className="card">
        <h2>New pay period</h2>
        <p className="hint">Both payouts cover the same work dates. Leave payout dates blank for salary five days after the period ends and allowances five days after salary.</p>
        <ActionForm
          submitLabel="Create pay period"
          onSubmit={async (values) => {
            const period = await api<PayPeriod>("/pay-periods", "POST", {
              startDate: `${values.month}-${values.half}`,
              payDate: values.payDate || null,
              allowanceDate: values.allowanceDate || null,
            });
            navigate(`/payroll/${period.id}`);
          }}
        >
          <Field label="Starting month"><input name="month" type="month" defaultValue={todayDate().slice(0, 7)} required /></Field>
          <Field label="Work dates covered">
            <select name="half">
              <option value="11">11th to 25th</option>
              <option value="26">26th to 10th of next month</option>
            </select>
          </Field>
          <DatePicker label="Salary payout date" name="payDate" />
          <DatePicker label="Allowance + OT payout date" name="allowanceDate" />
        </ActionForm>
      </section>

      <section className="card table-wrap">
        <h2>Pay periods</h2>
        <table>
          <thead><tr><th>Work dates covered</th><th>Salary payout date</th><th>Allowance + OT payout date</th><th>Status</th><th /></tr></thead>
          <tbody>
            {periods.data?.map((item) => (
              <tr key={item.id}>
                <td>{item.startDate} to {item.endDate}</td>
                <td>{item.payDate ?? "—"}</td>
                <td>{item.allowanceDate ?? "Combined"}</td>
                <td><span className={`badge ${item.status}`}>{item.status}</span></td>
                <td><Link to={`/payroll/${item.id}`}>Open</Link></td>
              </tr>
            ))}
            {periods.data?.length === 0 && <tr><td colSpan={5}>No pay periods yet.</td></tr>}
          </tbody>
        </table>
      </section>
    </>
  );
}
