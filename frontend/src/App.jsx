import { Routes, Route } from "react-router-dom";
import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
import ProtectedRoute from "./components/ProtectedRoute";
import Home from "./pages/Home";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Profile from "./pages/Profile";
import ComingSoon from "./pages/ComingSoon";
import NotFound from "./pages/NotFound";

const ATTENDEE = ["ATTENDEE"];
const ORGANIZER = ["ORGANIZER"];
const ADMIN = ["ADMIN"];

function App() {
  return (
    <div className="app-shell">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>
      <Navbar />

      <main id="main-content" className="app-main">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />

          {/* Public pages, built in Task 15 */}
          <Route path="/events" element={<ComingSoon title="Events" />} />
          <Route path="/events/:id" element={<ComingSoon title="Event details" />} />

          <Route
            path="/profile"
            element={
              <ProtectedRoute>
                <Profile />
              </ProtectedRoute>
            }
          />

          {/* Attendee pages, built in Task 16 */}
          <Route
            path="/events/:id/checkout"
            element={
              <ProtectedRoute roles={ATTENDEE}>
                <ComingSoon title="Checkout" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/my-tickets"
            element={
              <ProtectedRoute roles={ATTENDEE}>
                <ComingSoon title="My tickets" />
              </ProtectedRoute>
            }
          />

          {/* Organizer pages, built in Tasks 17 and 18 */}
          <Route
            path="/organizer"
            element={
              <ProtectedRoute roles={ORGANIZER}>
                <ComingSoon title="Organizer dashboard" />
              </ProtectedRoute>
            }
          />
          <Route
            path="/organizer/check-in"
            element={
              <ProtectedRoute roles={ORGANIZER}>
                <ComingSoon title="Check-in" />
              </ProtectedRoute>
            }
          />

          {/* Admin pages, built in Task 19 */}
          <Route
            path="/admin"
            element={
              <ProtectedRoute roles={ADMIN}>
                <ComingSoon title="Admin dashboard" />
              </ProtectedRoute>
            }
          />

          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>

      <Footer />
    </div>
  );
}

export default App;