import { NavLink } from "react-router-dom";
import "../pages/Dashboard.css";
import "./AdminNav.css";

const LINKS = [
  { to: "/admin", label: "Overview", end: true },
  { to: "/admin/events", label: "Events", end: false },
  { to: "/admin/categories", label: "Categories", end: false },
];

// The tabs at the top of every admin page
function AdminNav() {
  return (
    <nav className="admin-nav" aria-label="Admin sections">
      {LINKS.map((link) => (
        <NavLink key={link.to} to={link.to} end={link.end} className={({ isActive }) => (isActive ? "tab tab-active" : "tab")}>
          {link.label}
        </NavLink>
      ))}
    </nav>
  );
}

export default AdminNav;