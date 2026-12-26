import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from "react";
import { api } from "../services/api.service";
import { Search, X } from "lucide-react";
import { useRef } from "react";

export function SearchBox({ value, onChange, label }: {
  value: string; onChange: (value: string) => void; label: string;
}) {
  return (
    <label className="search">
      <Search size={17} />
      <input type="search" aria-label={label} placeholder={label} value={value} onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}

export function Editor({ children, onClose }: { children: ReactNode; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { ref.current?.showModal(); }, []);
  return (
    <dialog ref={ref} aria-labelledby="editor-title" onClose={onClose}>
      <button className="secondary close" aria-label="Close" onClick={() => ref.current?.close()}><X size={18} /></button>
      {children}
    </dialog>
  );
}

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
  const [saved, setSaved] = useState(false);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const values = Object.fromEntries(new FormData(form)) as Record<string, string>;
    setSaved(false);
    void run(() => onSubmit(values, form)).then(setSaved);
  }

  return (
    <form className="form" onSubmit={submit} onChange={() => setSaved(false)} aria-busy={busy}>
      {children}
      <button type="submit" disabled={busy}>{busy ? "Please wait…" : submitLabel}</button>
      {saved && <span className="success" role="status">Saved</span>}
      <ErrorMessage>{error}</ErrorMessage>
    </form>
  );
}
