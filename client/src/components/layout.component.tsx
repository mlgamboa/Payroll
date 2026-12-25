import { NavLink, Outlet } from "react-router-dom";
import type { User } from "../services/api.service";

const links = [
  ["/", "Dashboard"],
  ["/employees", "Employees"],
  ["/attendance", "Attendance"],
  ["/payroll", "Payroll"],
  ["/holidays", "Holidays"],
  ["/settings", "Settings"],
];

export function Layout({ user, onSignOut }: { user: User; onSignOut: () => void }) {
  return (
    <>
      <header className="topbar">
        <strong>Payroll</strong>
        <nav>
          {links.map(([path, label]) => <NavLink key={path} to={path} end={path === "/"}>{label}</NavLink>)}
        </nav>
        <span>{user.firstName} {user.lastName}</span>
        <button type="button" className="secondary" onClick={onSignOut}>Sign out</button>
      </header>
      <main className="content">
        <Outlet />
      </main>
    </>
  );
}
