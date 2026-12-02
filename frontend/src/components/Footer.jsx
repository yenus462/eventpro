import { Link } from "react-router-dom";
import { useAuth } from "../context/useAuth";
import Logo from "./Logo";
import "./Footer.css";

function Footer() {
  const { user } = useAuth();

  return (
    <footer className="footer">
      <div className="footer-inner">
        <div className="footer-brand">
          <Logo light />
          <p>Discover events, buy tickets and walk in with a QR code.</p>
        </div>

        <div>
          <h3>Explore</h3>
          <ul>
            <li>
              <Link to="/">Home</Link>
            </li>
            <li>
              <Link to="/events">Browse events</Link>
            </li>
          </ul>
        </div>

        <div>
          <h3>Your account</h3>
          <ul>
            {!user && (
              <>
                <li>
                  <Link to="/login">Login</Link>
                </li>
                <li>
                  <Link to="/register">Create an account</Link>
                </li>
              </>
            )}
            {user && user.role === "ATTENDEE" && (
              <li>
                <Link to="/my-tickets">My tickets</Link>
              </li>
            )}
            {user && user.role === "ORGANIZER" && (
              <li>
                <Link to="/organizer">Organizer dashboard</Link>
              </li>
            )}
            {user && user.role === "ADMIN" && (
              <li>
                <Link to="/admin">Admin dashboard</Link>
              </li>
            )}
            {user && (
              <li>
                <Link to="/profile">My profile</Link>
              </li>
            )}
          </ul>
        </div>
      </div>

      <div className="footer-bottom">
        <p>&copy; {new Date().getFullYear()} EventPro. All rights reserved.</p>
      </div>
    </footer>
  );
}

export default Footer;