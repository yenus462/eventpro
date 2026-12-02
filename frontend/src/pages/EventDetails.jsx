import { useCallback } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { useFetch } from "../hooks/useFetch";
import { usePageTitle } from "../hooks/usePageTitle";
import { useAuth } from "../context/useAuth";
import { fetchEvent } from "../api/events";
import { formatEventWhen, formatPrice, saleStatus } from "../lib/format";
import EventImage from "../components/EventImage";
import PageState from "../components/PageState";
import Icon from "../components/Icons";
import "./EventDetails.css";

// The buy area: what it shows depends on who is looking
function BuyArea({ event, canBuyNow, ended }) {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (ended) return <p className="buy-note">This event has ended.</p>;
  if (loading) return <p className="buy-note">Loading...</p>;

  if (!user) {
    return (
      <div>
        <p className="buy-note">Log in as an attendee to buy tickets.</p>
        <Link to="/login" state={{ from: location }} className="btn btn-primary">
          Log in to buy
        </Link>{" "}
        <Link to="/register" className="btn btn-outline">
          Create account
        </Link>
      </div>
    );
  }

  if (user.role !== "ATTENDEE") {
    return <p className="buy-note">Only attendee accounts can buy tickets.</p>;
  }

  if (!canBuyNow) {
    return <p className="buy-note">No tickets are on sale right now. Check the sale dates above.</p>;
  }

  return (
    <Link to={"/events/" + event.id + "/checkout"} className="btn btn-accent">
      <Icon name="ticket" size={18} />
      Get tickets
    </Link>
  );
}

function EventDetails() {
  const { id } = useParams();
  const request = useCallback(() => fetchEvent(id), [id]);
  const { data: event, loading, error, reload } = useFetch(request);

  usePageTitle(event ? event.title : "Event");

  if (loading || error) {
    return (
      <div className="container details-wrap">
        <Link to="/events" className="details-back">
          &larr; Back to events
        </Link>
        <PageState loading={loading} error={error} onRetry={reload} />
      </div>
    );
  }

  const now = new Date();
  const ended = new Date(event.endsAt) <= now;
  const canBuyNow = event.ticketTypes.some((t) => t.onSale);

  return (
    <div className="container details-wrap">
      <Link to="/events" className="details-back">
        &larr; Back to events
      </Link>

      <div className="details-hero">
        <EventImage event={event} className="details-image" />
      </div>

      <div className="details-layout">
        <div className="details-main">
          <span className="badge">{event.category.name}</span>
          <h1>{event.title}</h1>

          <ul className="details-facts">
            <li>
              <Icon name="calendar" size={18} />
              {formatEventWhen(event.startsAt, event.endsAt)}
            </li>
            <li>
              <Icon name="pin" size={18} />
              {event.venue}, {event.city}
            </li>
            <li>
              <Icon name="users" size={18} />
              Organized by {event.organizer.name}
            </li>
          </ul>

          <h2>About this event</h2>
          <p className="details-description">{event.description}</p>
        </div>

        <aside className="details-tickets card">
          <h2>Tickets</h2>

          {event.ticketTypes.length === 0 ? (
            <p className="buy-note">Tickets are not available yet.</p>
          ) : (
            <ul className="ticket-list">
              {event.ticketTypes.map((t) => {
                const status = saleStatus(t, now);
                return (
                  <li key={t.id} className="ticket-row">
                    <div>
                      <strong>{t.name}</strong>
                      <span className={"badge badge-" + status.tone}>{status.label}</span>
                    </div>
                    <span className="ticket-price">{formatPrice(t.priceCents)}</span>
                  </li>
                );
              })}
            </ul>
          )}

          <BuyArea event={event} canBuyNow={canBuyNow} ended={ended} />
        </aside>
      </div>
    </div>
  );
}

export default EventDetails;