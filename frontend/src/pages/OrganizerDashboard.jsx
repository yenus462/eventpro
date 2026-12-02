import { useCallback, useState } from "react";
import { Link } from "react-router-dom";
import { useFetch } from "../hooks/useFetch";
import { usePageTitle } from "../hooks/usePageTitle";
import { fetchOrganizerStats, fetchMyEvents } from "../api/organizer";
import { formatDateTime, formatPrice } from "../lib/format";
import { percent } from "../lib/formHelpers";
import PageState from "../components/PageState";
import SalesChart from "../components/SalesChart";
import StatusBadge from "../components/StatusBadge";
import "./Dashboard.css";

function OrganizerDashboard() {
  usePageTitle("Organizer dashboard");

  const [days, setDays] = useState(30);
  const statsRequest = useCallback(() => fetchOrganizerStats(days), [days]);
  const stats = useFetch(statsRequest);
  const events = useFetch(fetchMyEvents);

  const s = stats.data;

  return (
    <div className="container dash">
      <div className="dash-head">
        <div>
          <h1>Organizer dashboard</h1>
          <p className="dash-sub">Your events, sales and attendance at a glance.</p>
        </div>
        <div className="dash-actions">
          <Link to="/organizer/check-in" className="btn btn-outline">
            Check-in
          </Link>
          <Link to="/organizer/events/new" className="btn btn-accent">
            Create event
          </Link>
        </div>
      </div>

      <div className="toolbar">
        <div className="field">
          <label htmlFor="dash-days">Period</label>
          <select id="dash-days" value={days} onChange={(e) => setDays(Number(e.target.value))}>
            <option value={7}>Last 7 days</option>
            <option value={30}>Last 30 days</option>
            <option value={90}>Last 90 days</option>
          </select>
        </div>
      </div>

      <PageState loading={stats.loading} error={stats.error} onRetry={stats.reload} />

      {s && (
        <>
          <div className="stat-grid">
            <div className="stat-card">
              <div className="stat-number">{formatPrice(s.revenueCents)}</div>
              <div className="stat-label">Revenue</div>
              <div className="stat-note">Refunded {formatPrice(s.refundedCents)}</div>
            </div>
            <div className="stat-card">
              <div className="stat-number">
                {s.ticketsSold} / {s.capacity}
              </div>
              <div className="stat-label">Tickets sold</div>
              <div className="stat-note">{percent(s.sellThroughRate)} of capacity</div>
            </div>
            <div className="stat-card">
              <div className="stat-number">{s.paidOrders}</div>
              <div className="stat-label">Paid orders</div>
              <div className="stat-note">{s.cancelledOrders} cancelled</div>
            </div>
            <div className="stat-card">
              <div className="stat-number">{s.upcomingEvents}</div>
              <div className="stat-label">Upcoming events</div>
              <div className="stat-note">
                {s.events.total} total &middot; {s.events.DRAFT} drafts
              </div>
            </div>
            <div className="stat-card">
              <div className="stat-number">{percent(s.attendanceRate)}</div>
              <div className="stat-label">Attendance</div>
              <div className="stat-note">{s.checkedIn} checked in</div>
            </div>
          </div>

          <div className="panel">
            <h2 style={{ marginBottom: 12 }}>Sales over time</h2>
            <SalesChart rows={s.salesByDay} />
          </div>

          {s.topEvents.length > 0 && (
            <div className="panel">
              <h2 style={{ marginBottom: 12 }}>Top events by revenue</h2>
              <ul className="list-plain">
                {s.topEvents.map((e) => (
                  <li key={e.id}>
                    <Link to={"/organizer/events/" + e.id}>{e.title}</Link>
                    <span>
                      {e.ticketsSold} tickets &middot; <strong>{formatPrice(e.revenueCents)}</strong>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      )}

      <div className="panel">
        <div className="panel-head">
          <h2>My events</h2>
        </div>

        <PageState loading={events.loading} error={events.error} onRetry={events.reload} />

        {events.data && events.data.length === 0 && (
          <p className="dash-sub">
            You have no events yet. <Link to="/organizer/events/new">Create your first event</Link>.
          </p>
        )}

        {events.data && events.data.length > 0 && (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Event</th>
                  <th>Status</th>
                  <th>Tickets</th>
                  <th>Revenue</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {events.data.map((e) => (
                  <tr key={e.id}>
                    <td>
                      <strong>{e.title}</strong>
                      <span className="cell-sub">{formatDateTime(e.startsAt)}</span>
                    </td>
                    <td>
                      <StatusBadge status={e.status} />
                    </td>
                    <td>{e.ticketsSold} sold</td>
                    <td>{formatPrice(e.revenueCents)}</td>
                    <td>
                      <Link to={"/organizer/events/" + e.id} className="btn btn-outline btn-small">
                        Manage
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

export default OrganizerDashboard;