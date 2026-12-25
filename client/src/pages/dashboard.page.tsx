import { Link } from "react-router-dom";
import { ErrorMessage, useLoad } from "../components/ui.component";
import type { Employee, PayPeriod } from "../services/api.service";

export function DashboardPage() {
  const employees = useLoad<Employee[]>("/employees");
  const periods = useLoad<PayPeriod[]>("/pay-periods");
  const latest = periods.data?.[0];

  return (
    <>
      <h1>Dashboard</h1>
      <ErrorMessage>{employees.error || periods.error}</ErrorMessage>
      <div className="grid">
        <section className="card">
          <h2>Active employees</h2>
          <p className="stat">{employees.data?.filter((item) => item.status === "active").length ?? "…"}</p>
          <Link to="/employees">Manage employees</Link>
        </section>
        <section className="card">
          <h2>Latest cutoff</h2>
          <p className="stat">{latest ? `${latest.startDate} to ${latest.endDate}` : "None yet"}</p>
          <Link to={latest ? `/payroll/${latest.id}` : "/payroll"}>
            {latest ? `Open (${latest.status})` : "Create a cutoff"}
          </Link>
        </section>
      </div>
    </>
  );
}
