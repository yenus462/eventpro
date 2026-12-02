import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/useAuth";
import { getErrorMessage } from "../api/client";
import { usePageTitle } from "../hooks/usePageTitle";
import Alert from "../components/Alert";
import "./Form.css";

const HOME_FOR_ROLE = { ATTENDEE: "/events", ORGANIZER: "/organizer" };

function Register() {
  usePageTitle("Create an account");

  const [role, setRole] = useState("ATTENDEE");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const { register } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (event) => {
    event.preventDefault();

    // Quick checks for instant feedback. The backend checks everything again.
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setError("");
    setSubmitting(true);

    try {
      const user = await register(name, email, phone, password, role);
      navigate(HOME_FOR_ROLE[user.role] || "/", { replace: true });
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  const roleOption = (value, label) => (
    <label className={role === value ? "role-option role-option-selected" : "role-option"}>
      <input type="radio" name="role" value={value} checked={role === value} onChange={() => setRole(value)} />
      {label}
    </label>
  );

  return (
    <div className="form-page">
      <form className="form-card" onSubmit={handleSubmit}>
        <h1>Create your account</h1>
        <p className="form-intro">Join EventPro in under a minute.</p>

        <label as="span">I want to</label>
        <div className="role-choice">
          {roleOption("ATTENDEE", "Attend events")}
          {roleOption("ORGANIZER", "Organize events")}
        </div>

        <label htmlFor="name">Full name</label>
        <input
          id="name"
          type="text"
          placeholder="Your full name"
          autoComplete="name"
          maxLength="100"
          value={name}
          onChange={(event) => setName(event.target.value)}
          required
        />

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

        <label htmlFor="phone">Phone</label>
        <input
          id="phone"
          type="tel"
          placeholder="Your phone number"
          autoComplete="tel"
          maxLength="15"
          value={phone}
          onChange={(event) => setPhone(event.target.value)}
          required
        />

        <label htmlFor="password">Password</label>
        <input
          id="password"
          type="password"
          placeholder="At least 8 characters"
          autoComplete="new-password"
          maxLength="72"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          required
        />

        <label htmlFor="confirmPassword">Confirm password</label>
        <input
          id="confirmPassword"
          type="password"
          placeholder="Repeat your password"
          autoComplete="new-password"
          maxLength="72"
          value={confirmPassword}
          onChange={(event) => setConfirmPassword(event.target.value)}
          required
        />

        <Alert type="error" message={error} />

        <button type="submit" className="btn btn-primary" disabled={submitting}>
          {submitting ? "Creating account..." : "Create account"}
        </button>

        <p className="form-footer">
          Already have an account? <Link to="/login">Login</Link>
        </p>

        <p className="form-note">
          This is a demonstration environment. Payments are simulated, so please do not enter real card details.
        </p>
      </form>
    </div>
  );
}

export default Register;