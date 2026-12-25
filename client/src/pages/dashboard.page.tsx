import { ArrowRight, CalendarDays, Clock3, Users } from "lucide-react";
import { Link } from "react-router-dom";
import { ErrorMessage, peso, todayDate, useLoad } from "../components/ui.component";
import type { AttendanceRow, Employee, PayPeriod, PeriodDetail } from "../services/api.service";

function LatestTotal({ id }: { id: number }) {
  const { data, error } = useLoad<PeriodDetail>(`/pay-periods/${id}`);
  if (error) return <ErrorMessage>{error}</ErrorMessage>;
  return <strong className="total">{data ? peso(data.total) : "Loading…"}</strong>;
}

export function DashboardPage() {
  const employees = useLoad<Employee[]>("/employees");
  const periods = useLoad<PayPeriod[]>("/pay-periods");
  const attendance = useLoad<AttendanceRow[]>(`/attendance?date=${todayDate()}`);
  const latest = periods.data?.[0];
  const active = employees.data?.filter((item) => item.status === "active");
  const recorded = attendance.data?.filter((row) => row.status !== "none").length;
  const date = new Date().toLocaleDateString("en-PH", { dateStyle: "full", timeZone: "Asia/Manila" });

  return (
    <>
      <div className="heading">
        <h1>Dashboard</h1>
        <span className="hint"><CalendarDays size={16} /> {date}</span>
      </div>
      <ErrorMessage>{employees.error || periods.error || attendance.error}</ErrorMessage>
      <div className="overview">
        <section className="hero">
          <p>Latest cutoff {latest && <span className={`badge ${latest.status}`}>{latest.status}</span>}</p>
          {latest ? (
            <>
              <LatestTotal key={latest.id} id={latest.id} />
              <p>Net pay · {latest.startDate} to {latest.endDate}</p>
            </>
          ) : <h2>{periods.data ? "No cutoffs yet" : "Payroll overview"}</h2>}
          <Link className="button" to={latest ? `/payroll/${latest.id}` : "/payroll"}>
            {latest ? "Review payroll" : "Set up payroll"} <ArrowRight size={16} />
          </Link>
        </section>
        <section className="card">
          <h2><Clock3 /> Today's attendance</h2>
          <p><strong className="count">{recorded ?? "—"}</strong> of {attendance.data?.length ?? "—"} recorded</p>
          <progress aria-label="Attendance recorded" value={recorded} max={attendance.data?.length || 1} />
          <Link to="/attendance">Record attendance <ArrowRight size={16} /></Link>
        </section>
        <section className="card">
          <h2><Users /> Active employees</h2>
          <strong className="count">{active?.length ?? "—"}</strong>
          <div className="departments">
            {[...new Set(active?.map((item) => item.department.name))].map((name) => (
              <span key={name}>{name} <b>{active?.filter((item) => item.department.name === name).length}</b></span>
            ))}
          </div>
          <Link to="/employees">Manage employees <ArrowRight size={16} /></Link>
        </section>
      </div>
      <section className="card">
        <div className="heading"><h2>Recent cutoffs</h2><Link to="/payroll">View all <ArrowRight size={16} /></Link></div>
        {periods.data?.slice(0, 5).map((period) => (
          <Link className="cutoff" key={period.id} to={`/payroll/${period.id}`}>
            {period.startDate} to {period.endDate}
            <span className={`badge ${period.status}`}>{period.status}</span><ArrowRight size={16} />
          </Link>
        ))}
        {periods.data?.length === 0 && <p className="hint">Create your first cutoff in Payroll to review pay and print payslips.</p>}
      </section>
    </>
  );
}
