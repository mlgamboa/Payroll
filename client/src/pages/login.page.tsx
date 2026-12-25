import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { Brand } from "../components/layout.component";
import { ActionForm, Field } from "../components/ui.component";
import { api, type User } from "../services/api.service";

export function LoginPage({ onSignIn }: { onSignIn: (user: User) => void }) {
  const [visible, setVisible] = useState(false);
  return (
    <main className="login">
      <section className="card">
        <Brand />
        <h1>Sign in</h1>
        <ActionForm
          submitLabel="Sign in"
          onSubmit={async (values) => onSignIn((await api<{ user: User }>("/login", "POST", values)).user)}
        >
          <Field label="Username"><input name="userName" autoComplete="username" required /></Field>
          <div className="password">
            <Field label="Password">
              <input name="password" type={visible ? "text" : "password"} autoComplete="current-password" required />
            </Field>
            <button type="button" aria-label={visible ? "Hide password" : "Show password"} onClick={() => setVisible(!visible)}>
              {visible ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
        </ActionForm>
      </section>
    </main>
  );
}
