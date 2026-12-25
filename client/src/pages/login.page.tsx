import { ActionForm, Field } from "../components/ui.component";
import { api, type User } from "../services/api.service";

export function LoginPage({ onSignIn }: { onSignIn: (user: User) => void }) {
  return (
    <main className="login">
      <section className="card">
        <h1>Payroll sign in</h1>
        <ActionForm
          submitLabel="Sign in"
          onSubmit={async (values) => onSignIn((await api<{ user: User }>("/login", "POST", values)).user)}
        >
          <Field label="Username"><input name="userName" autoComplete="username" required /></Field>
          <Field label="Password">
            <input name="password" type="password" autoComplete="current-password" required />
          </Field>
        </ActionForm>
      </section>
    </main>
  );
}
