import { useCallback, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useFetch } from "../hooks/useFetch";
import { usePageTitle } from "../hooks/usePageTitle";
import { fetchEvent } from "../api/events";
import { createOrder } from "../api/orders";
import { getErrorMessage } from "../api/client";
import { formatEventWhen, formatPrice, saleStatus } from "../lib/format";
import { MAX_TICKETS_PER_ORDER } from "../lib/orderUi";
import EventImage from "../components/EventImage";
import PageState from "../components/PageState";
import Alert from "../components/Alert";
import "./Attendee.css";

function Checkout() {
  const { id } = useParams();
  const navigate = useNavigate();
  const request = useCallback(() => fetchEvent(id), [id]);
  const { data: event, loading, error, reload } = useFetch(request);

  const [quantities, setQuantities] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");

  usePageTitle(event ? "Checkout: " + event.title : "Checkout");

  if (loading || error) {
    return (
      <div className="container att-page">
        <Link to="/events" className="att-back">
          &larr; Back to events
        </Link>
        <PageState loading={loading} error={error} onRetry={reload} />
      </div>
    );
  }

  const now = new Date();
  const ended = new Date(event.endsAt) <= now;
  const lines = event.ticketTypes.filter((t) => (quantities[t.id] || 0) > 0);
  const totalQty = lines.reduce((sum, t) => sum + quantities[t.id], 0);
  const totalCents = lines.reduce((sum, t) => sum + quantities[t.id] * t.priceCents, 0);

  // Changes one quantity by +1 or -1, keeping every limit
  const changeQty = (type, delta) => {
    setSubmitError("");
    setQuantities((previous) => {
      const current = previous[type.id] || 0;
      const others = Object.entries(previous).reduce(
        (sum, [key, quantity]) => (key === String(type.id) ? sum : sum + quantity),
        0
      );
      const max = Math.min(type.remaining, MAX_TICKETS_PER_ORDER - others);
      const next = Math.max(0, Math.min(current + delta, max));
      return { ...previous, [type.id]: next };
    });
  };

  const handlePay = async () => {
    setSubmitting(true);
    setSubmitError("");
    try {
      const items = lines.map((t) => ({ ticketTypeId: t.id, quantity: quantities[t.id] }));
      const order = await createOrder(event.id, items);
      navigate("/orders/" + order.id, { replace: true, state: { justBought: true } });
    } catch (err) {
      setSubmitError(getErrorMessage(err));
      if (err.response && err.response.status === 409) {
        // Stock changed while the buyer was choosing: show the fresh numbers
        setQuantities({});
        reload();
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (ended) {
    return (
      <div className="container att-page">
        <div className="empty-box">
          <h1>This event has ended</h1>
          <p>Tickets can no longer be bought.</p>
          <Link to="/events" className="btn btn-primary">
            Browse events
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="container att-page">
      <Link to={"/events/" + event.id} className="att-back">
        &larr; Back to event
      </Link>

      <div className="att-head">
        <h1>Checkout</h1>
        <p className="att-sub">Choose your tickets. You can buy up to {MAX_TICKETS_PER_ORDER} per order.</p>
      </div>

      <div className="checkout-layout">
        <div className="card">
          <div className="checkout-event">
            <EventImage event={event} />
            <div>
              <h2>{event.title}</h2>
              <p className="att-sub">{formatEventWhen(event.startsAt, event.endsAt)}</p>
              <p className="att-sub">
                {event.venue}, {event.city}
              </p>
            </div>
          </div>

          {event.ticketTypes.map((type) => {
            const status = saleStatus(type, now);
            const quantity = quantities[type.id] || 0;
            const others = totalQty - quantity;
            const max = Math.min(type.remaining, MAX_TICKETS_PER_ORDER - others);

            return (
              <div className="type-row" key={type.id}>
                <div className="type-info">
                  <strong>{type.name}</strong>
                  <span className="type-price">{formatPrice(type.priceCents)}</span>
                  <span className={"badge badge-" + status.tone}>{status.label}</span>
                </div>

                {type.onSale ? (
                  <div className="stepper">
                    <button
                      type="button"
                      aria-label={"Remove one " + type.name + " ticket"}
                      onClick={() => changeQty(type, -1)}
                      disabled={quantity === 0}
                    >
                      &minus;
                    </button>
                    <output aria-live="polite">{quantity}</output>
                    <button
                      type="button"
                      aria-label={"Add one " + type.name + " ticket"}
                      onClick={() => changeQty(type, 1)}
                      disabled={quantity >= max}
                    >
                      +
                    </button>
                  </div>
                ) : (
                  <span className="hint">Not available</span>
                )}
              </div>
            );
          })}
        </div>

        <aside className="card summary">
          <h2>Order summary</h2>

          {lines.length === 0 ? (
            <p className="hint">Add at least one ticket to continue.</p>
          ) : (
            lines.map((t) => (
              <div className="summary-line" key={t.id}>
                <span>
                  {quantities[t.id]} &times; {t.name}
                </span>
                <span>{formatPrice(quantities[t.id] * t.priceCents)}</span>
              </div>
            ))
          )}

          <div className="summary-total">
            <span>Total</span>
            <span>{totalCents === 0 ? "Free" : formatPrice(totalCents)}</span>
          </div>

          <Alert type="error" message={submitError} />

          <button type="button" className="btn btn-accent" disabled={totalQty === 0 || submitting} onClick={handlePay}>
            {submitting ? "Processing..." : totalCents === 0 ? "Get free tickets" : "Pay " + formatPrice(totalCents)}
          </button>

          <p className="demo-note">
            Demo payment: no card is needed. Pressing the button marks the order as paid. The total is
            always calculated by the server.
          </p>
        </aside>
      </div>
    </div>
  );
}

export default Checkout;