import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from "react";
import { api } from "../services/api.service";

export const peso = (value: number | string) =>
  new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP" }).format(Number(value));

export const todayDate = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila" }).format(new Date());

export function useLoad<T>(path: string) {
  const [data, setData] = useState<T>();
  const [error, setError] = useState("");
  const [version, setVersion] = useState(0);
  const reload = useCallback(() => setVersion((current) => current + 1), []);

  useEffect(() => setData(undefined), [path]);
  useEffect(() => {
    let current = true;
    api<T>(path)
      .then((result) => { if (current) { setData(result); setError(""); } })
      .catch((reason: Error) => { if (current) setError(reason.message); });
    return () => { current = false; };
  }, [path, version]);

  return { data, error, reload };
}

export function useAction() {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function run(work: () => Promise<unknown>) {
    setBusy(true);
    setError("");
    try {
      await work();
      return true;
    } catch (reason) {
      setError((reason as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  }

  return { error, busy, run };
}

export function ErrorMessage({ children }: { children?: string }) {
  return children ? <p className="error" role="alert">{children}</p> : null;
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
    </label>
  );
}

export function ActionForm({ onSubmit, submitLabel, children }: {
  onSubmit: (values: Record<string, string>, form: HTMLFormElement) => Promise<unknown>;
  submitLabel: string;
  children: ReactNode;
}) {
  const { error, busy, run } = useAction();

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = Object.fromEntries(new FormData(form)) as Record<string, string>;
    void run(() => onSubmit(values, form));
  }

  return (
    <form className="form" onSubmit={submit}>
      {children}
      <button type="submit" disabled={busy}>{submitLabel}</button>
      <ErrorMessage>{error}</ErrorMessage>
    </form>
  );
}
