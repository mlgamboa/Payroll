import { useEffect, useState } from "react";
import "./App.css";

type ApiStatus = "checking" | "online" | "offline";

function App() {
  const [apiStatus, setApiStatus] = useState<ApiStatus>("checking");

  useEffect(() => {
    const controller = new AbortController();

    fetch("/api/health", { signal: controller.signal })
      .then((response) => {
        if (!response.ok) {
          throw new Error(`API returned ${response.status}`);
        }
        setApiStatus("online");
      })
      .catch((error: unknown) => {
        if (error instanceof Error && error.name === "AbortError") {
          return;
        }
        setApiStatus("offline");
      });

    return () => controller.abort();
  }, []);

  return (
    <main className="page">
      <section className="welcome-card" aria-labelledby="welcome-title">
        <div className="brand-mark" aria-hidden="true">
          P
        </div>
        <p className="eyebrow">PAYROLL WORKSPACE</p>
        <h1 id="welcome-title">Your payroll starts here.</h1>
        <p className="intro">
          The workspace is ready. Build your payroll tools from this starting
          point.
        </p>
        <div className="service-status" role="status">
          <span className={`status-dot status-${apiStatus}`} />
          <span>
            API{" "}
            {apiStatus === "checking"
              ? "connecting"
              : apiStatus === "online"
                ? "connected"
                : "unavailable"}
          </span>
        </div>
      </section>
    </main>
  );
}

export default App;
