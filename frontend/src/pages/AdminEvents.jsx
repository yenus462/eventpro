import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useFetch } from "../hooks/useFetch";
import { usePageTitle } from "../hooks/usePageTitle";
import { fetchAdminEvents, moderateEvent } from "../api/admin";
import { fetchCategories } from "../api/events";
import { getErrorMessage } from "../api/client";
import { formatDateTime, formatPrice } from "../lib/format";
import AdminNav from "../components/AdminNav";
import Alert from "../components/Alert";
import Pagination from "../components/Pagination";
import StatusBadge from "../components/StatusBadge";
import "./Dashboard.css";

function AdminEvents() {
  usePageTitle("Moderate events");

  const [status, setStatus] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [retry, setRetry] = useState(0);
  const [result, setResult] = useState({ data: null, error: "" });
  const [notice, setNotice] = useState({ type: "success", text: "" });
  const [busyId, setBusyId] = useState(null);

  const categories = useFetch(fetchCategories);

  // Old rows stay visible while new ones load, so the table does not flash
  useEffect(() => {
    let cancelled = false;

    fetchAdminEvents({ status, categoryId, search, page, pageSize: 10 })
      .then((data) => {
        if (!cancelled) setResult({ data, error: "" });
      })
      .catch((err) => {
        if (!cancelled) setResult((previous) => ({ data: previous.data, error: getErrorMessage(err) }));
      });

    return () => {
      cancelled = true;
    };
  }, [status, categoryId, search, page, retry]);

  const { data, error } = result;

  const handleSearch = (event) => {
    event.preventDefault();
    setSearch(searchInput.trim());
    setPage(1);
  };

  const clearFilters = () => {
    setStatus("");
    setCategoryId("");
    setSearchInput("");
    setSearch("");
    setPage(1);
  };

  const handleModerate = async (event, action) => {
    const question =
      action === "cancel"
        ? 'Cancel "' + event.title + '"? This cannot be undone. Buyers will be able to cancel their orders for a refund.'
        : 'Unpublish "' + event.title + '"? It will disappear from the public pages and go back to a draft.';
    if (!window.confirm(question)) return;

    setBusyId(event.id);
    setNotice({ type: "success", text: "" });
    try {
      await moderateEvent(event.id, action);
      setNotice({ type: "success", text: action === "cancel" ? "The event was cancelled." : "The event was unpublished." });
    } catch (err) {
      setNotice({ type: "error", text: getErrorMessage(err) });
    } finally {
      setBusyId(null);
      setRetry((n) => n + 1);
    }
  };

  return (
    <div className="container dash">
      <div className="dash-head">
        <div>
          <h1>Admin</h1>
          <p className="dash-sub">All events on the platform. Unpublish or cancel events that break the rules.</p>
        </div>
      </div>

      <AdminNav />

      <div className="panel">
        <div className="toolbar">
          <div className="field">
            <label htmlFor="ae-status">Status</label>
            <select
              id="ae-status"
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All</option>
              <option value="PUBLISHED">Published</option>
              <option value="DRAFT">Draft</option>
              <option value="CANCELLED">Cancelled</option>
            </select>
          </div>

          <div className="field">
            <label htmlFor="ae-category">Category</label>
            <select
              id="ae-category"
              value={categoryId}
              onChange={(e) => {
                setCategoryId(e.target.value);
                setPage(1);
              }}
            >
              <option value="">All categories</option>
              {(categories.data || []).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <form className="toolbar" onSubmit={handleSearch} style={{ marginBottom: 0 }}>
            <div className="field">
              <label htmlFor="ae-search">Search title, city or organizer</label>
              <input id="ae-search" type="text" maxLength="100" value={searchInput} onChange={(e) => setSearchInput(e.target.value)} />
            </div>
            <button type="submit" className="btn btn-primary btn-small">
              Search
            </button>
          </form>

          <button type="button" className="btn btn-outline btn-small" onClick={clearFilters}>
            Clear filters
          </button>
        </div>

        <Alert type={notice.type} message={notice.text} />

        {error && (
          <>
            <Alert type="error" message={error} />
            <button type="button" className="btn btn-outline btn-small" onClick={() => setRetry((n) => n + 1)}>
              Try again
            </button>
          </>
        )}
        {!data && !error && <p className="dash-sub">Loading...</p>}

        {data && data.events.length === 0 && <p className="dash-sub">No events match these filters.</p>}

        {data && data.events.length > 0 && (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Event</th>
                  <th>Organizer</th>
                  <th>Status</th>
                  <th>Sales</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {data.events.map((e) => (
                  <tr key={e.id}>
                    <td>
                      <strong>{e.title}</strong>
                      <span className="cell-sub">{e.category.name}</span>
                      <span className="cell-sub">
                        {e.venue}, {e.city}
                      </span>
                      <span className="cell-sub">{formatDateTime(e.startsAt)}</span>
                    </td>
                    <td>
                      {e.organizer.name}
                      <span className="cell-sub">{e.organizer.email}</span>
                    </td>
                    <td>
                      <StatusBadge status={e.status} />
                    </td>
                    <td>
                      {e.ticketsSold} / {e.capacity}
                      <span className="cell-sub">{formatPrice(e.revenueCents)}</span>
                      <span className="cell-sub">{e.orderCount} orders</span>
                    </td>
                    <td>
                      <div className="row-actions">
                        {e.status === "PUBLISHED" && (
                          <Link to={"/events/" + e.id} className="btn btn-outline btn-small">
                            View
                          </Link>
                        )}
                        {e.status === "PUBLISHED" && (
                          <button type="button" className="btn btn-outline btn-small" disabled={busyId === e.id} onClick={() => handleModerate(e, "unpublish")}>
                            Unpublish
                          </button>
                        )}
                        {e.status !== "CANCELLED" && (
                          <button type="button" className="btn btn-outline btn-small" disabled={busyId === e.id} onClick={() => handleModerate(e, "cancel")}>
                            Cancel
                          </button>
                        )}
                        {e.status === "CANCELLED" && "-"}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {data && <Pagination page={page} totalPages={data.pagination.totalPages} onChange={setPage} />}
      </div>
    </div>
  );
}

export default AdminEvents;