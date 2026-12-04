import { useCallback, useState } from "react";
import { Link } from "react-router-dom";
import { useFetch } from "../hooks/useFetch";
import { usePageTitle } from "../hooks/usePageTitle";
import { fetchAdminStats } from "../api/admin";
import { formatPrice } from "../lib/format";
import { percent } from "../lib/formHelpers";
import AdminNav from "../components/AdminNav";
import PageState from "../components/PageState";
import SalesChart from "../components/SalesChart";
import "./Dashboard.css";

function AdminDashboard() {
  usePageTitle("Admin dashboard");

  const [days, setDays] = useState(30);
  const request = useCallback(() => fetchAdminStats(days), [days]);
  const { data: s, loading, error, reload } = useFetch(request);

  return (
    <div className="container dash">
      <div className="dash-head">
        <div>
          <h1>Admin</h1>
          <p className="dash-sub">Platform overview, event moderation and categories.</p>
        </div>
      </div>

      <AdminNav />

      <div className="toolbar">
        <div className="field">
          <label htmlFor="admin-days">Period</label>
          <select id="admin-days" value={days} onChange={(e) => setDays(Number(e.target.value))}>
            <option value={7}>Last 7 days</option>
            <option value={30}>Last 30 days</option>
            <option value={90}>Last 90 days</option>
          </select>
        </div>
      </div>

      <PageState loading={loading} error={error} onRetry={reload} />

      {s && (
        <>
          <div className="stat-grid">
            <div className="stat-card">
              <div className="stat-number">{formatPrice(s.revenueCents)}</div>
              <div className="stat-label">Revenue</div>
              <div className="stat-note">Refunded {formatPrice(s.refundedCents)}</div>
            </div>
            <div className="stat-card">
              <div className="stat-number">{s.ticketsSold}</div>
              <div className="stat-label">Tickets sold</div>
              <div className="stat-note">{s.checkedIn} checked in</div>
            </div>
            <div className="stat-card">
              <div className="stat-number">{s.orders.PAID}</div>
              <div className="stat-label">Paid orders</div>
              <div className="stat-note">{s.orders.CANCELLED} cancelled</div>
            </div>
            <div className="stat-card">
              <div className="stat-number">{s.events.total}</div>
              <div className="stat-label">Events</div>
              <div className="stat-note">
                {s.events.PUBLISHED} published &middot; {s.events.DRAFT} drafts &middot; {s.events.CANCELLED} cancelled
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-number">{s.upcomingEvents}</div>
              <div className="stat-label">Upcoming events</div>
            </div>
            <div className="stat-card">
              <div className="stat-number">{s.users.total}</div>
              <div className="stat-label">Users</div>
              <div className="stat-note">
                {s.users.ATTENDEE} attendees &middot; {s.users.ORGANIZER} organizers &middot; {s.users.ADMIN} admin
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-number">{percent(s.attendanceRate)}</div>
              <div className="stat-label">Attendance</div>
              <div className="stat-note">Checked in versus paid tickets</div>
            </div>
          </div>

          <div className="panel">
            <h2 style={{ marginBottom: 12 }}>Sales over time</h2>
            <SalesChart rows={s.salesByDay} />
          </div>

          <div className="panel">
            <h2 style={{ marginBottom: 12 }}>Quick actions</h2>
            <div className="dash-actions">
              <Link to="/admin/events" className="btn btn-primary btn-small">
                Moderate events
              </Link>
              <Link to="/admin/categories" className="btn btn-outline btn-small">
                Manage categories
              </Link>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

export default AdminDashboard;