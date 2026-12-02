    import { useCallback, useState } from "react";
import { Link, useLocation, useParams } from "react-router-dom";
import { useFetch } from "../hooks/useFetch";
import { usePageTitle } from "../hooks/usePageTitle";
import { fetchOrder, cancelOrder } from "../api/orders";
import { getErrorMessage } from "../api/client";
import { formatEventWhen, formatDateTime, formatPrice } from "../lib/format";
import { cancelRule, ticketStateOf } from "../lib/orderUi";
import PageState from "../components/PageState";
import Alert from "../components/Alert";
import StatusBadge from "../components/StatusBadge";
import TicketCard from "../components/TicketCard";
import "./Attendee.css";

function OrderDetails() {
  const { id } = useParams();
  const location = useLocation();
  const justBought = Boolean(location.state && location.state.justBought);

  const request = useCallback(() => fetchOrder(id), [id]);
  const { data: order, loading, error, reload } = useFetch(request);

  const [notice, setNotice] = useState({ type: "success", text: "" });
  const [busy, setBusy] = useState(false);

  usePageTitle(order ? "Order #" + order.id : "Order");

  if (loading || error) {
    return (
      <div className="container att-page">
        <Link to="/my-tickets" className="att-back">
          &larr; My tickets
        </Link>
        <PageState loading={loading} error={error} onRetry={reload} />
      </div>
    );
  }

  const rule = cancelRule(order);
  const now = new Date();

  const handleCancel = async () => {
    if (!window.confirm("Cancel this order? The tickets will stop working and go back on sale.")) return;

    setBusy(true);
    setNotice({ type: "success", text: "" });
    try {
      const result = await cancelOrder(order.id);
      const refund = result.refundCents === 0 ? "" : " Refund: " + formatPrice(result.refundCents) + ".";
      setNotice({ type: "success", text: result.message + refund });
    } catch (err) {
      setNotice({ type: "error", text: getErrorMessage(err) });
    } finally {
      setBusy(false);
      reload();
    }
  };

  return (
    <div className="container att-page">
      <Link to="/my-tickets" className="att-back">
        &larr; My tickets
      </Link>

      {justBought && (
        <Alert type="success" message="Your tickets are ready! Show the QR code at the entrance." />
      )}
      <Alert type={notice.type} message={notice.text} />

      <div className="card">
        <div className="order-top">
          <div>
            <h1>Order #{order.id}</h1>
            <p className="att-sub">Placed on {formatDateTime(order.createdAt)}</p>
          </div>
          <StatusBadge status={order.status} />
        </div>

        <h2 style={{ fontSize: "1.2rem" }}>
          <Link to={"/events/" + order.event.id}>{order.event.title}</Link>
        </h2>
        <p className="att-sub">{formatEventWhen(order.event.startsAt, order.event.endsAt)}</p>
        <p className="att-sub">
          {order.event.venue}, {order.event.city}
        </p>

        <ul className="order-items">
          {order.items.map((item) => (
            <li key={item.id}>
              <span>
                {item.quantity} &times; {item.ticketType.name}
              </span>
              <span>{formatPrice(item.quantity * item.unitPriceCents)}</span>
            </li>
          ))}
        </ul>

        <div className="summary-total">
          <span>Total</span>
          <span>{order.totalCents === 0 ? "Free" : formatPrice(order.totalCents)}</span>
        </div>

        {order.status === "CANCELLED" && order.cancelledAt && (
          <p className="hint">Cancelled on {formatDateTime(order.cancelledAt)}. The refund was simulated.</p>
        )}

        {order.status === "PAID" && (
          <div className="order-card-actions">
            <button type="button" className="btn btn-outline btn-small" onClick={handleCancel} disabled={!rule.allowed || busy}>
              {busy ? "Cancelling..." : "Cancel order"}
            </button>
            {!rule.allowed && <span className="hint">{rule.reason}</span>}
          </div>
        )}
      </div>

      <div className="ticket-grid">
        <h2>Your tickets ({order.tickets.length})</h2>
        {order.tickets.map((ticket) => (
          <TicketCard
            key={ticket.id}
            code={ticket.code}
            state={ticketStateOf(order, ticket, now)}
            ticketTypeName={ticket.ticketType.name}
          />
        ))}
      </div>
    </div>
  );
}

export default OrderDetails;