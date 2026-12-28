import { ActionForm, ErrorMessage, Field, useLoad } from "../components/ui.component";
import { api, type Department, type SalaryGrade, type Settings } from "../services/api.service";

export function SettingsPage() {
  const departments = useLoad<Department[]>("/departments");
  const grades = useLoad<SalaryGrade[]>("/salary-grades");
  const settings = useLoad<Settings>("/settings");

  return (
    <>
      <h1>Settings</h1>
      <ErrorMessage>{departments.error || grades.error || settings.error}</ErrorMessage>

      <section className="card">
        <h2>Pay rules</h2>
        {settings.data && (
          <ActionForm
            submitLabel="Save pay rules"
            onSubmit={async (values) => {
              await api("/settings", "PUT", {
                otMultiplier: Number(values.otMultiplier),
                holidayOtMultiplier: Number(values.holidayOtMultiplier),
                hoursPerDay: Number(values.hoursPerDay),
              });
              settings.reload();
            }}
          >
            <Field label="Ordinary overtime multiplier (1.25 = 125%)">
              <input name="otMultiplier" type="number" min="1" max="3" step="0.01" defaultValue={settings.data.otMultiplier} required />
            </Field>
            <Field label="Holiday overtime premium (× holiday rate, 1.30 gives 1.69 special and 2.60 regular)">
              <input name="holidayOtMultiplier" type="number" min="1" max="3" step="0.01" defaultValue={settings.data.holidayOtMultiplier} required />
            </Field>
            <Field label="Paid hours per day">
              <input name="hoursPerDay" type="number" min="1" max="24" step="0.01" defaultValue={settings.data.hoursPerDay} required />
            </Field>
          </ActionForm>
        )}
      </section>

      <section className="card">
        <h2>Departments</h2>
        {departments.data?.map((item) => (
          <ActionForm
            key={item.id}
            submitLabel="Rename"
            onSubmit={async (values) => { await api(`/departments/${item.id}`, "PUT", values); departments.reload(); }}
          >
            <Field label="Name"><input name="name" defaultValue={item.name} required /></Field>
          </ActionForm>
        ))}
        <ActionForm
          submitLabel="Add department"
          onSubmit={async (values, form) => {
            await api("/departments", "POST", values);
            form.reset();
            departments.reload();
          }}
        >
          <Field label="New department"><input name="name" required /></Field>
        </ActionForm>
      </section>

      <section className="card">
        <h2>Salary grades</h2>
        <p className="hint">Changing a grade does not change employees' existing rates.</p>
        {grades.data?.map((item) => (
          <ActionForm
            key={item.id}
            submitLabel="Save"
            onSubmit={async (values) => {
              await api(`/salary-grades/${item.id}`, "PUT", { grade: values.grade, dailyRate: Number(values.dailyRate) });
              grades.reload();
            }}
          >
            <Field label="Grade"><input name="grade" defaultValue={item.grade} required /></Field>
            <Field label="Daily rate"><input name="dailyRate" type="number" min="0.01" step="0.01" defaultValue={item.dailyRate} required /></Field>
          </ActionForm>
        ))}
        <ActionForm
          submitLabel="Add grade"
          onSubmit={async (values, form) => {
            await api("/salary-grades", "POST", { grade: values.grade, dailyRate: Number(values.dailyRate) });
            form.reset();
            grades.reload();
          }}
        >
          <Field label="New grade"><input name="grade" required /></Field>
          <Field label="Daily rate"><input name="dailyRate" type="number" min="0.01" step="0.01" required /></Field>
        </ActionForm>
      </section>
    </>
  );
}
