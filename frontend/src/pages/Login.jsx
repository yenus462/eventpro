import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/useAuth";
import { getErrorMessage } from "../api/client";
import { usePageTitle } from "../hooks/usePageTitle";
import Alert from "../components/Alert";
import "./Form.css";

// Where each role lands after logging in
const HOME_FOR_ROLE = { ATTENDEE: "/events", ORGANIZER: "/organizer", ADMIN: "/admin" };

function Login() {
  usePageTitle("Login");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  // If the user was sent here from a protected page, we return them there afterwards
  const from = location.state && location.state.from && location.state.from.pathname;

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      const user = await login(email, password);
      navigate(from || HOME_FOR_ROLE[user.role] || "/", { replace: true });
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="form-page">
      <form className="form-card" onSubmit={handleSubmit}>
        <h1>Welcome back</h1>
        <p className="form-intro">Log in to see your tickets and events.</p>

        <label htmlFor="email">Email</label>
        <input
          id="email"
          type="email"
          placeholder="you@example.com"
          autoComplete="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          required
        />

        <label htmlFor="password">Password</label>
        <input
          id="password"
          type="password"
          placeholder="Your password"
          autoComplete="current-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          required
        />

        <Alert type="error" message={error} />

        <button type="submit" className="btn btn-primary" disabled={submitting}>
          {submitting ? "Logging in..." : "Login"}
        </button>

        <p className="form-footer">
          New to EventPro? <Link to="/register">Create an account</Link>
        </p>
      </form>
    </div>
  );
}

export default Login;