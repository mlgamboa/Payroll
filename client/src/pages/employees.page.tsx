import { useState } from "react";
import { Plus } from "lucide-react";
import { ActionForm, Editor, ErrorMessage, Field, peso, SearchBox, todayDate, useLoad } from "../components/ui.component";
import { DatePicker } from "../components/pickers.component";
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
      <Field label="Monthly rate (optional, fills daily rate ÷ 26)">
        <input type="number" min="0.01" step="0.01" onChange={(event) => {
          const monthly = Number(event.target.value);
          const daily = event.target.form!.elements.namedItem("dailyRate") as HTMLInputElement;
          if (monthly > 0) daily.value = (monthly / 26).toFixed(4);
        }} />
      </Field>
      <Field label="Daily rate"><input name="dailyRate" type="number" min="0.0001" step="0.0001" required /></Field>
      <DatePicker label="Effective from" name="effectiveFrom" defaultValue={todayDate()} required />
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
  const [selectedId, setSelectedId] = useState<number | "new" | null>(null);
  const [query, setQuery] = useState("");
  const [department, setDepartment] = useState("");
  const matches = employees.data?.filter((item) =>
    (!department || String(item.departmentId) === department) &&
    `${item.firstName} ${item.lastName} ${item.employeeNo}`.toLowerCase().includes(query.trim().toLowerCase()),
  );
  const selected = employees.data?.find((item) => item.id === selectedId);

  async function save(values: Record<string, string>) {
    const data = {
      employeeNo: values.employeeNo,
      firstName: values.firstName,
      lastName: values.lastName,
      departmentId: Number(values.departmentId),
      hiredDate: values.hiredDate || null,
      email: values.email,
      status: values.status,
      lateExempt: values.lateExempt === "on",
      premiumExempt: values.premiumExempt === "on",
    };
    if (selected) {
      await api(`/employees/${selected.id}`, "PUT", data);
    } else {
      await api("/employees", "POST", { ...data, rate: toRate(values) });
      setSelectedId(null);
    }
    employees.reload();
  }

  return (
    <>
      <div className="heading">
        <h1>Employees</h1>
        <button onClick={() => setSelectedId("new")}><Plus size={17} /> Add employee</button>
      </div>
      <div className="toolbar">
        <SearchBox label="Search by name or number" value={query} onChange={setQuery} />
        <select aria-label="Filter department" value={department} onChange={(e) => setDepartment(e.target.value)}>
          <option value="">All departments</option>
          {departments.data?.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
        <span role="status">{matches?.length ?? "—"} of {employees.data?.length ?? "—"}</span>
      </div>
      <ErrorMessage>{employees.error || departments.error || grades.error}</ErrorMessage>
      <section className="card table-wrap">
        <table>
          <thead>
            <tr><th>No.</th><th>Name</th><th>Department</th><th>Daily rate</th><th>Email</th><th>Status</th><th /></tr>
          </thead>
          <tbody>
            {matches?.map((item) => (
              <tr key={item.id}>
                <td>{item.employeeNo}</td>
                <td>{item.lastName}, {item.firstName}</td>
                <td>{item.department.name}</td>
                <td>{item.currentRate === null ? "—" : peso(item.currentRate)}</td>
                <td>{item.email ?? "—"}</td>
                <td><span className={`badge ${item.status}`}>{item.status}</span></td>
                <td><button type="button" className="secondary" onClick={() => setSelectedId(item.id)}>Edit</button></td>
              </tr>
            ))}
            {employees.data?.length === 0 && <tr><td colSpan={7}>No employees yet.</td></tr>}
            {!!employees.data?.length && !matches?.length && <tr><td colSpan={7}>No matches. Try another name or department.</td></tr>}
          </tbody>
        </table>
      </section>

      {selectedId !== null && <Editor onClose={() => setSelectedId(null)}>
      <section>
        <h2 id="editor-title">{selected ? `Edit ${selected.firstName} ${selected.lastName}` : "Add employee"}</h2>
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
            <DatePicker label="Date hired" name="hiredDate" defaultValue={selected?.hiredDate ?? ""} />
            <Field label="Email"><input type="email" name="email" defaultValue={selected?.email ?? ""} maxLength={254} /></Field>
            <Field label="Status">
              <select name="status" defaultValue={selected?.status ?? "active"}>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
            </Field>
            <label className="check">
              <input name="lateExempt" type="checkbox" defaultChecked={selected?.lateExempt} /> No late deductions
            </label>
            <label className="check">
              <input name="premiumExempt" type="checkbox" defaultChecked={selected?.premiumExempt} /> No holiday premium or overtime (managers, consultants)
            </label>
            {!selected && <RateFields grades={grades.data} />}
          </ActionForm>
        )}
      </section>

      {selected && grades.data && (
        <section key={`rate-${selected.id}`}>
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
      </Editor>}
    </>
  );
}
