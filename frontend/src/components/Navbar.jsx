import { useEffect, useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../context/useAuth";
import Logo from "./Logo";
import "./Navbar.css";

// NavLink adds the class "active" to the link of the current page
const linkClass = ({ isActive }) => (isActive ? "active" : undefined);

function Navbar() {
  const { user, loading, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  const closeMenu = () => setOpen(false);

  // Escape closes the mobile menu
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  const handleLogout = () => {
    closeMenu();
    logout();
    navigate("/");
  };

  const role = user ? user.role : null;

  return (
    <nav className="navbar" aria-label="Main">
      <Link to="/" className="navbar-brand" onClick={closeMenu} aria-label="EventPro home">
        <Logo />
      </Link>

      <button
        type="button"
        className="navbar-toggle"
        aria-expanded={open}
        aria-controls="nav-links"
        onClick={() => setOpen(!open)}
      >
        {open ? "Close" : "Menu"}
      </button>

      <div id="nav-links" className={open ? "navbar-links open" : "navbar-links"}>
        <NavLink to="/events" className={linkClass} onClick={closeMenu}>
          Events
        </NavLink>

        {role === "ATTENDEE" && (
          <NavLink to="/my-tickets" className={linkClass} onClick={closeMenu}>
            My Tickets
          </NavLink>
        )}
        {role === "ORGANIZER" && (
          <>
            <NavLink to="/organizer" end className={linkClass} onClick={closeMenu}>
              Dashboard
            </NavLink>
            <NavLink to="/organizer/check-in" className={linkClass} onClick={closeMenu}>
              Check-in
            </NavLink>
          </>
        )}
        {role === "ADMIN" && (
          <NavLink to="/admin" className={linkClass} onClick={closeMenu}>
            Admin
          </NavLink>
        )}

        {!loading && !user && (
          <>
            <NavLink to="/login" className={linkClass} onClick={closeMenu}>
              Login
            </NavLink>
            <Link to="/register" className="navbar-cta" onClick={closeMenu}>
              Sign up
            </Link>
          </>
        )}

        {user && (
          <>
            <NavLink
              to="/profile"
              className={({ isActive }) => "navbar-user" + (isActive ? " active" : "")}
              onClick={closeMenu}
            >
              {user.name}
            </NavLink>
            <button type="button" className="navbar-logout" onClick={handleLogout}>
              Logout
            </button>
          </>
        )}
      </div>
    </nav>
  );
}

export default Navbar;