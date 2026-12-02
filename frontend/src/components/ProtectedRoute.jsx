import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/useAuth";
import PageState from "./PageState";

// Wraps a page.  Usage:
//   <ProtectedRoute roles={["ORGANIZER"]}><Page /></ProtectedRoute>
// - Not logged in: sent to /login, and brought back afterwards
// - Wrong role: sent to the home page
// This only improves the experience. The backend is what really enforces access.
function ProtectedRoute({ roles, children }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) return <PageState loading />;

  if (!user) return <Navigate to="/login" replace state={{ from: location }} />;

  if (roles && !roles.includes(user.role)) return <Navigate to="/" replace />;

  return children;
}

export default ProtectedRoute;