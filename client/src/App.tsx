import { useEffect, useState } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { Layout } from "./components/layout.component";
import { AttendancePage } from "./pages/attendance.page";
import { DashboardPage } from "./pages/dashboard.page";
import { EmployeesPage } from "./pages/employees.page";
import { HolidaysPage } from "./pages/holidays.page";
import { LoginPage } from "./pages/login.page";
import { PayPeriodPage } from "./pages/pay-period.page";
import { PayrollPage } from "./pages/payroll.page";
import { SettingsPage } from "./pages/settings.page";
import { api, unauthorizedEvent, type User } from "./services/api.service";
import "./App.css";

export default function App() {
  const [user, setUser] = useState<User | null>();

  useEffect(() => {
    const signedOut = () => setUser(null);
    window.addEventListener(unauthorizedEvent, signedOut);
    api<{ user: User }>("/me").then((data) => setUser(data.user)).catch(signedOut);
    return () => window.removeEventListener(unauthorizedEvent, signedOut);
  }, []);

  async function signOut() {
    try {
      await api("/logout", "POST");
      setUser(null);
    } catch (error) {
      window.alert((error as Error).message);
    }
  }

  if (user === undefined) return <p className="login">Loading…</p>;
  if (!user) return <LoginPage onSignIn={setUser} />;

  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout user={user} onSignOut={signOut} />}>
          <Route index element={<DashboardPage />} />
          <Route path="employees" element={<EmployeesPage />} />
          <Route path="attendance" element={<AttendancePage />} />
          <Route path="payroll" element={<PayrollPage />} />
          <Route path="payroll/:id" element={<PayPeriodPage />} />
          <Route path="holidays" element={<HolidaysPage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
