import { lazy, Suspense } from "react";
import { Routes, Route, useLocation } from "react-router-dom";
import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
import ProtectedRoute from "./components/ProtectedRoute";
import ErrorBoundary from "./components/ErrorBoundary";
import RouteEffects from "./components/RouteEffects";
import OfflineBanner from "./components/OfflineBanner";
import PageState from "./components/PageState";
import Home from "./pages/Home";
import Events from "./pages/Events";
import EventDetails from "./pages/EventDetails";
import Login from "./pages/Login";
import Register from "./pages/Register";
import Profile from "./pages/Profile";
import Checkout from "./pages/Checkout";
import OrderDetails from "./pages/OrderDetails";
import MyTickets from "./pages/MyTickets";
import NotFound from "./pages/NotFound";

// Organizer and admin pages (and the chart and scanner libraries they use) load only when needed
const OrganizerDashboard = lazy(() => import("./pages/OrganizerDashboard"));
const OrganizerEventNew = lazy(() => import("./pages/OrganizerEventNew"));
const OrganizerEvent = lazy(() => import("./pages/OrganizerEvent"));
const CheckIn = lazy(() => import("./pages/CheckIn"));
const AdminDashboard = lazy(() => import("./pages/AdminDashboard"));
const AdminEvents = lazy(() => import("./pages/AdminEvents"));
const AdminCategories = lazy(() => import("./pages/AdminCategories"));

const ATTENDEE = ["ATTENDEE"];
const ORGANIZER = ["ORGANIZER"];
const ADMIN = ["ADMIN"];

function App() {
  const { pathname } = useLocation();

  return (
    <div className="app-shell">
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>
      <OfflineBanner />
      <Navbar />
      <RouteEffects />

      <main id="main-content" className="app-main" tabIndex="-1">
        <ErrorBoundary resetKey={pathname}>
          <Suspense fallback={<PageState loading />}>
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/events" element={<Events />} />
              <Route path="/events/:id" element={<EventDetails />} />
              <Route path="/login" element={<Login />} />
              <Route path="/register" element={<Register />} />

              <Route
                path="/profile"
                element={
                  <ProtectedRoute>
                    <Profile />
                  </ProtectedRoute>
                }
              />

              {/* Attendee pages */}
              <Route
                path="/events/:id/checkout"
                element={
                  <ProtectedRoute roles={ATTENDEE}>
                    <Checkout />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/orders/:id"
                element={
                  <ProtectedRoute roles={ATTENDEE}>
                    <OrderDetails />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/my-tickets"
                element={
                  <ProtectedRoute roles={ATTENDEE}>
                    <MyTickets />
                  </ProtectedRoute>
                }
              />

              {/* Organizer pages */}
              <Route
                path="/organizer"
                element={
                  <ProtectedRoute roles={ORGANIZER}>
                    <OrganizerDashboard />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/organizer/events/new"
                element={
                  <ProtectedRoute roles={ORGANIZER}>
                    <OrganizerEventNew />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/organizer/events/:id"
                element={
                  <ProtectedRoute roles={ORGANIZER}>
                    <OrganizerEvent />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/organizer/check-in"
                element={
                  <ProtectedRoute roles={ORGANIZER}>
                    <CheckIn />
                  </ProtectedRoute>
                }
              />

              {/* Admin pages */}
              <Route
                path="/admin"
                element={
                  <ProtectedRoute roles={ADMIN}>
                    <AdminDashboard />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/events"
                element={
                  <ProtectedRoute roles={ADMIN}>
                    <AdminEvents />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/categories"
                element={
                  <ProtectedRoute roles={ADMIN}>
                    <AdminCategories />
                  </ProtectedRoute>
                }
              />

              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
        </ErrorBoundary>
      </main>

      <Footer />
    </div>
  );
}

export default App;