import { useCallback, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useFetch } from "../hooks/useFetch";
import { usePageTitle } from "../hooks/usePageTitle";
import { fetchMyEvent, updateEvent, changeEventStatus, deleteEvent } from "../api/organizer";
import { fetchCategories } from "../api/events";
import { getErrorMessage } from "../api/client";
import { formatEventWhen } from "../lib/format";
import PageState from "../components/PageState";
import Alert from "../components/Alert";
import StatusBadge from "../components/StatusBadge";
import EventForm from "../components/EventForm";
import TicketTypesManager from "../components/TicketTypesManager";
import AttendeesPanel from "../components/AttendeesPanel";
import AnalyticsPanel from "../components/AnalyticsPanel";
import "./Dashboard.css";

const TABS = [
  { key: "details", label: "Details" },
  { key: "tickets", label: "Ticket types" },
  { key: "attendees", label: "Attendees" },
  { key: "analytics", label: "Analytics" },
];

function OrganizerEvent() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const request = useCallback(() => fetchMyEvent(id), [id]);
  const { data: event, loading, error, reload } = useFetch(request);
  const categories = useFetch(fetchCategories);

  const [notice, setNotice] = useState({ type: "success", text: "" });
  const [busy, setBusy] = useState(false);

  usePageTitle(event ? "Manage: " + event.title : "Manage event");

  if (loading || error) {
    return (
      <div className="container dash">
        <Link to="/organizer" className="dash-back">
          &larr; Dashboard
        </Link>
        <PageState loading={loading} error={error} onRetry={reload} />
      </div>
    );
  }

  const requestedTab = searchParams.get("tab");
  const tab = TABS.some((t) => t.key === requestedTab) ? requestedTab : "details";
  const cancelled = event.status === "CANCELLED";
  const canDelete = event.ticketsSold === 0 && event.orderCount === 0;

  const runStatus = async (action, question, successText) => {
    if (question && !window.confirm(question)) return;
    setBusy(true);
    setNotice({ type: "success", text: "" });
    try {
      await changeEventStatus(event.id, action);
      setNotice({ type: "success", text: successText });
    } catch (err) {
      setNotice({ type: "error", text: getErrorMessage(err) });
    } finally {
      setBusy(false);
      reload();
    }
  };

  const handleDelete = async () => {
    if (!window.confirm("Permanently delete this event? This cannot be undone.")) return;
    setBusy(true);
    try {
      await deleteEvent(event.id);
      navigate("/organizer", { replace: true });
    } catch (err) {
      setNotice({ type: "error", text: getErrorMessage(err) });
      setBusy(false);
    }
  };

  const handleSave = async (body) => {
    await updateEvent(event.id, body);
    reload();
  };

  return (
    <div className="container dash">
      <Link to="/organizer" className="dash-back">
        &larr; Dashboard
      </Link>

      <div className="dash-head">
        <div>
          <h1>{event.title}</h1>
          <p className="dash-sub">
            <StatusBadge status={event.status} /> &nbsp;{formatEventWhen(event.startsAt, event.endsAt)}
          </p>
        </div>

        <div className="dash-actions">
          {event.status === "PUBLISHED" && (
            <>
              <Link to={"/events/" + event.id} className="btn btn-outline btn-small">
                View public page
              </Link>
              <Link to={"/organizer/check-in?event=" + event.id} className="btn btn-outline btn-small">
                Check-in
              </Link>
            </>
          )}
          {event.status === "DRAFT" && (
            <button type="button" className="btn btn-accent btn-small" disabled={busy} onClick={() => runStatus("publish", "", "The event is now published and visible to everyone.")}>
              Publish
            </button>
          )}
          {event.status === "PUBLISHED" && (
            <button
              type="button"
              className="btn btn-outline btn-small"
              disabled={busy || event.ticketsSold > 0}
              title={event.ticketsSold > 0 ? "Tickets were sold. Cancel the event instead." : "Hide the event from the public"}
              onClick={() => runStatus("unpublish", "Unpublish this event? It will disappear from the public pages.", "The event is now a draft.")}
            >
              Unpublish
            </button>
          )}
          {!cancelled && (
            <button
              type="button"
              className="btn btn-outline btn-small"
              disabled={busy}
              onClick={() => runStatus("cancel", "Cancel this event? This cannot be undone. Buyers will be able to cancel their orders for a refund.", "The event was cancelled.")}
            >
              Cancel event
            </button>
          )}
          <button
            type="button"
            className="btn btn-outline btn-small"
            disabled={busy || !canDelete}
            title={canDelete ? "Delete this event" : "Events with sales cannot be deleted. Cancel them instead."}
            onClick={handleDelete}
          >
            Delete
          </button>
        </div>
      </div>

      <Alert type={notice.type} message={notice.text} />

      <div className="tabs" role="tablist" aria-label="Event sections">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={tab === t.key}
            className={tab === t.key ? "tab tab-active" : "tab"}
            onClick={() => setSearchParams({ tab: t.key }, { replace: true })}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "details" && (
        <>
          <PageState loading={categories.loading} error={categories.error} onRetry={categories.reload} />
          {cancelled && <div className="panel">This event is cancelled, so its details can no longer be changed.</div>}
          {!cancelled && categories.data && (
            <EventForm initial={event} categories={categories.data} onSubmit={handleSave} submitLabel="Save changes" successText="Event details saved." />
          )}
        </>
      )}
      {tab === "tickets" && <TicketTypesManager event={event} onChanged={reload} />}
      {tab === "attendees" && <AttendeesPanel eventId={event.id} />}
      {tab === "analytics" && <AnalyticsPanel eventId={event.id} />}
    </div>
  );
}

export default OrganizerEvent;