import { useEffect, useState } from "react";
import { fetchAttendees } from "../api/organizer";
import { getErrorMessage } from "../api/client";
import { formatDateTime } from "../lib/format";
import StatusBadge from "./StatusBadge";
import Pagination from "./Pagination";
import Alert from "./Alert";
import "../pages/Dashboard.css";

// The people who hold tickets for one event.
// refreshKey: change it to reload the list. onCheckIn(code): adds a "Check in" button to valid tickets.
function AttendeesPanel({ eventId, refreshKey = 0, onCheckIn }) {
  const [stateFilter, setStateFilter] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [retry, setRetry] = useState(0);
  const [result, setResult] = useState({ data: null, error: "" });

  // Old rows stay visible while new ones load, so the table does not flash
  useEffect(() => {
    let cancelled = false;

    fetchAttendees(eventId, { state: stateFilter, search, page, pageSize: 10 })
      .then((data) => {
        if (!cancelled) setResult({ data, error: "" });
      })
      .catch((err) => {
        if (!cancelled) setResult((previous) => ({ data: previous.data, error: getErrorMessage(err) }));
      });

    return () => {
      cancelled = true;
    };
  }, [eventId, stateFilter, search, page, refreshKey, retry]);

  const { data, error } = result;

  const handleSearch = (event) => {
    event.preventDefault();
    setSearch(searchInput.trim());
    setPage(1);
  };

  return (
    <div className="panel">
      <div className="panel-head">
        <h2>Attendees</h2>
        {data && <span className="dash-sub">{data.pagination.total} tickets</span>}
      </div>

      <div className="toolbar">
        <div className="field">
          <label htmlFor="att-state">Show</label>
          <select
            id="att-state"
            value={stateFilter}
            onChange={(e) => {
              setStateFilter(e.target.value);
              setPage(1);
            }}
          >
            <option value="">All tickets</option>
            <option value="valid">Not checked in</option>
            <option value="used">Checked in</option>
            <option value="cancelled">Cancelled</option>
          </select>
        </div>

        <form className="toolbar" onSubmit={handleSearch} style={{ marginBottom: 0 }}>
          <div className="field">
            <label htmlFor="att-search">Search name, email or code</label>
            <input id="att-search" type="text" maxLength="100" value={searchInput} onChange={(e) => setSearchInput(e.target.value)} />
          </div>
          <button type="submit" className="btn btn-primary btn-small">
            Search
          </button>
        </form>
      </div>

      {error && (
        <>
          <Alert type="error" message={error} />
          <button type="button" className="btn btn-outline btn-small" onClick={() => setRetry((n) => n + 1)}>
            Try again
          </button>
        </>
      )}
      {!data && !error && <p className="dash-sub">Loading...</p>}

      {data && data.attendees.length === 0 && <p className="dash-sub">No tickets match.</p>}

      {data && data.attendees.length > 0 && (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Attendee</th>
                <th>Ticket</th>
                <th>Status</th>
                {onCheckIn && <th>Action</th>}
              </tr>
            </thead>
            <tbody>
              {data.attendees.map((a) => (
                <tr key={a.id}>
                  <td>
                    <strong>{a.attendee.name}</strong>
                    <span className="cell-sub">{a.attendee.email}</span>
                  </td>
                  <td>
                    {a.ticketType}
                    <span className="cell-sub" style={{ fontFamily: "Consolas, monospace" }}>
                      {a.code}
                    </span>
                  </td>
                  <td>
                    <StatusBadge status={a.state} />
                    {a.checkedInAt && <span className="cell-sub">{formatDateTime(a.checkedInAt)}</span>}
                  </td>
                  {onCheckIn && (
                    <td>
                      {a.state === "VALID" ? (
                        <button type="button" className="btn btn-primary btn-small" onClick={() => onCheckIn(a.code)}>
                          Check in
                        </button>
                      ) : (
                        "-"
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {data && <Pagination page={page} totalPages={data.pagination.totalPages} onChange={setPage} />}
    </div>
  );
}

export default AttendeesPanel;