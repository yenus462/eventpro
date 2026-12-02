import { Link, useSearchParams } from "react-router-dom";
import { useFetch } from "../hooks/useFetch";
import { usePageTitle } from "../hooks/usePageTitle";
import { fetchMyEvents } from "../api/organizer";
import { formatDateTime } from "../lib/format";
import PageState from "../components/PageState";
import CheckInConsole from "../components/CheckInConsole";
import "./Dashboard.css";

function CheckIn() {
  usePageTitle("Check-in");

  const { data: events, loading, error, reload } = useFetch(fetchMyEvents);
  const [searchParams, setSearchParams] = useSearchParams();

  if (loading || error) {
    return (
      <div className="container dash">
        <PageState loading={loading} error={error} onRetry={reload} />
      </div>
    );
  }

  // Only published events that have not ended can be checked in
  const now = new Date();
  const eligible = events
    .filter((e) => e.status === "PUBLISHED" && new Date(e.endsAt) > now)
    .sort((a, b) => new Date(a.startsAt) - new Date(b.startsAt));

  if (eligible.length === 0) {
    return (
      <div className="container dash">
        <div className="dash-head">
          <h1>Check-in</h1>
        </div>
        <div className="panel">
          <p>You have no published events that are still running or coming up.</p>
          <p style={{ marginTop: 12 }}>
            <Link to="/organizer" className="btn btn-primary btn-small">
              Go to my dashboard
            </Link>
          </p>
        </div>
      </div>
    );
  }

  const requestedId = Number(searchParams.get("event"));
  const selected = eligible.find((e) => e.id === requestedId) || eligible[0];

  return (
    <div className="container dash">
      <div className="dash-head">
        <div>
          <h1>Check-in</h1>
          <p className="dash-sub">Scan tickets at the entrance. Each ticket works once.</p>
        </div>

        <div className="field" style={{ minWidth: 260 }}>
          <label htmlFor="checkin-event">Event</label>
          <select id="checkin-event" value={selected.id} onChange={(e) => setSearchParams({ event: e.target.value }, { replace: true })}>
            {eligible.map((e) => (
              <option key={e.id} value={e.id}>
                {e.title} ({formatDateTime(e.startsAt)})
              </option>
            ))}
          </select>
        </div>
      </div>

      <CheckInConsole key={selected.id} event={selected} />
    </div>
  );
}

export default CheckIn;