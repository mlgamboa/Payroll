import { ActionForm, ErrorMessage, Field, useAction, useLoad } from "../components/ui.component";
import { DatePicker } from "../components/pickers.component";
import { api, type Holiday } from "../services/api.service";

export function HolidaysPage() {
  const holidays = useLoad<Holiday[]>("/holidays");
  const action = useAction();

  return (
    <>
      <h1>Holidays</h1>
      <section className="card">
        <ActionForm
          submitLabel="Add holiday"
          onSubmit={async (values, form) => {
            await api("/holidays", "POST", { ...values, multiplier: Number(values.multiplier) });
            form.reset();
            holidays.reload();
          }}
        >
          <DatePicker label="Date" name="date" required />
          <Field label="Name"><input name="name" required /></Field>
          <Field label="Type">
            <select
              name="type"
              onChange={(event) => {
                const multiplier = event.target.form!.elements.namedItem("multiplier") as HTMLInputElement;
                multiplier.value = event.target.value === "regular" ? "2" : "1.3";
              }}
            >
              <option value="regular">Regular holiday</option>
              <option value="special">Special day</option>
            </select>
          </Field>
          <Field label="Pay multiplier">
            <input name="multiplier" type="number" min="1" max="5" step="0.01" defaultValue="2" required />
          </Field>
        </ActionForm>
      </section>
      <ErrorMessage>{holidays.error || action.error}</ErrorMessage>
      <section className="card table-wrap">
        <table>
          <thead><tr><th>Date</th><th>Name</th><th>Type</th><th>Multiplier</th><th /></tr></thead>
          <tbody>
            {holidays.data?.map((item) => (
              <tr key={item.id}>
                <td>{item.date}</td><td>{item.name}</td><td>{item.type}</td><td>×{Number(item.multiplier)}</td>
                <td>
                  <button
                    type="button"
                    className="secondary"
                    onClick={() => window.confirm(`Delete ${item.name}?`) && action.run(async () => {
                      await api(`/holidays/${item.id}`, "DELETE");
                      holidays.reload();
                    })}
                  >
                    Delete
                  </button>
                </td>
              </tr>
            ))}
            {holidays.data?.length === 0 && <tr><td colSpan={5}>No holidays yet.</td></tr>}
          </tbody>
        </table>
      </section>
    </>
  );
}
