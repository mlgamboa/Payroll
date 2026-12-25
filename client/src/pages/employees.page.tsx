import { useState } from "react";
import { ActionForm, ErrorMessage, Field, peso, todayDate, useLoad } from "../components/ui.component";
import { api, type Department, type Employee, type SalaryGrade } from "../services/api.service";

function RateFields({ grades }: { grades: SalaryGrade[] }) {
  return (
    <>
      <Field label="Salary grade">
        <select
          name="salaryGradeId"
          onChange={(event) => {
            const grade = grades.find((item) => item.id === Number(event.target.value));
            if (grade) (event.target.form!.elements.namedItem("dailyRate") as HTMLInputElement).value = grade.dailyRate;
          }}
        >
          <option value="">None</option>
          {grades.map((grade) => <option key={grade.id} value={grade.id}>{grade.grade}</option>)}
        </select>
      </Field>
      <Field label="Daily rate"><input name="dailyRate" type="number" min="0.01" step="0.01" required /></Field>
      <Field label="Effective from"><input name="effectiveFrom" type="date" defaultValue={todayDate()} required /></Field>
    </>
  );
}

const toRate = (values: Record<string, string>) => ({
  dailyRate: Number(values.dailyRate),
  effectiveFrom: values.effectiveFrom,
  salaryGradeId: values.salaryGradeId ? Number(values.salaryGradeId) : null,
});

export function EmployeesPage() {
  const employees = useLoad<Employee[]>("/employees");
  const departments = useLoad<Department[]>("/departments");
  const grades = useLoad<SalaryGrade[]>("/salary-grades");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const selected = employees.data?.find((item) => item.id === selectedId);

  async function save(values: Record<string, string>, form: HTMLFormElement) {
    const data = {
      employeeNo: values.employeeNo,
      firstName: values.firstName,
      lastName: values.lastName,
      departmentId: Number(values.departmentId),
      hiredDate: values.hiredDate || null,
      gcashNumber: values.gcashNumber,
      status: values.status,
      lateExempt: values.lateExempt === "on",
    };
    if (selected) {
      await api(`/employees/${selected.id}`, "PUT", data);
    } else {
      await api("/employees", "POST", { ...data, rate: toRate(values) });
      form.reset();
    }
    employees.reload();
  }

  return (
    <>
      <h1>Employees</h1>
      <ErrorMessage>{employees.error || departments.error || grades.error}</ErrorMessage>
      <section className="card table-wrap">
        <table>
          <thead>
            <tr><th>No.</th><th>Name</th><th>Department</th><th>Daily rate</th><th>GCash</th><th>Status</th><th /></tr>
          </thead>
          <tbody>
            {employees.data?.map((item) => (
              <tr key={item.id}>
                <td>{item.employeeNo}</td>
                <td>{item.lastName}, {item.firstName}</td>
                <td>{item.department.name}</td>
                <td>{item.currentRate === null ? "—" : peso(item.currentRate)}</td>
                <td>{item.gcashNumber ?? "—"}</td>
                <td>{item.status}</td>
                <td><button type="button" className="secondary" onClick={() => setSelectedId(item.id)}>Edit</button></td>
              </tr>
            ))}
            {employees.data?.length === 0 && <tr><td colSpan={7}>No employees yet.</td></tr>}
          </tbody>
        </table>
      </section>

      <section className="card" key={selected?.id ?? "new"}>
        <h2>{selected ? `Edit ${selected.firstName} ${selected.lastName}` : "Add employee"}</h2>
        {departments.data && grades.data && (
          <ActionForm onSubmit={save} submitLabel={selected ? "Save changes" : "Add employee"}>
            <Field label="Employee no."><input name="employeeNo" defaultValue={selected?.employeeNo} maxLength={20} required /></Field>
            <Field label="First name"><input name="firstName" defaultValue={selected?.firstName} required /></Field>
            <Field label="Last name"><input name="lastName" defaultValue={selected?.lastName} required /></Field>
            <Field label="Department">
              <select name="departmentId" defaultValue={selected?.departmentId}>
                {departments.data.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
              </select>
            </Field>
            <Field label="Date hired"><input name="hiredDate" type="date" defaultValue={selected?.hiredDate ?? ""} /></Field>
            <Field label="GCash number"><input name="gcashNumber" defaultValue={selected?.gcashNumber ?? ""} maxLength={20} /></Field>
            <Field label="Status">
              <select name="status" defaultValue={selected?.status ?? "active"}>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
            </Field>
            <label className="check">
              <input name="lateExempt" type="checkbox" defaultChecked={selected?.lateExempt} /> No late deductions
            </label>
            {!selected && <RateFields grades={grades.data} />}
          </ActionForm>
        )}
        {selected && <button type="button" className="secondary" onClick={() => setSelectedId(null)}>Close</button>}
      </section>

      {selected && grades.data && (
        <section className="card" key={`rate-${selected.id}`}>
          <h2>Daily rate history</h2>
          <ul>
            {selected.rates.map((rate) => <li key={rate.id}>{peso(rate.dailyRate)} from {rate.effectiveFrom}</li>)}
          </ul>
          <ActionForm
            submitLabel="Save rate"
            onSubmit={async (values) => {
              await api(`/employees/${selected.id}/rates`, "POST", toRate(values));
              employees.reload();
            }}
          >
            <RateFields grades={grades.data} />
          </ActionForm>
        </section>
      )}
    </>
  );
}
