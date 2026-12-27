import { NavLink, Outlet } from "react-router-dom";
import { CalendarDays, Clock3, LayoutDashboard, LogOut, Settings, Users, Wallet } from "lucide-react";
import type { User } from "../services/api.service";

const links = [
  ["/", "Dashboard", LayoutDashboard],
  ["/employees", "Employees", Users],
  ["/attendance", "Attendance", Clock3],
  ["/payroll", "Payroll", Wallet],
  ["/holidays", "Holidays", CalendarDays],
  ["/settings", "Settings", Settings],
] as const;

export function Brand() {
  return <strong className="brand"><img src="/assets/ac-payroll.png" alt="" />AC Payroll</strong>;
}

export function Layout({ user, onSignOut }: { user: User; onSignOut: () => void }) {
  return (
    <>
      <header className="topbar">
        <Brand />
        <nav>
          {links.map(([path, label, Icon]) => (
            <NavLink key={path} to={path} end={path === "/"}><Icon size={17} aria-hidden="true" />{label}</NavLink>
          ))}
        </nav>
        <span className="account">{user.firstName} {user.lastName}</span>
        <button type="button" className="secondary" onClick={onSignOut}><LogOut size={16} />Sign out</button>
      </header>
      <main className="content">
        <Outlet />
      </main>
    </>
  );
}
