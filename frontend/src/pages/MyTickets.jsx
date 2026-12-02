import { useCallback, useState } from "react";
import { Link } from "react-router-dom";
import { useFetch } from "../hooks/useFetch";
import { usePageTitle } from "../hooks/usePageTitle";
import { fetchMyTickets } from "../api/tickets";
import { fetchMyOrders, cancelOrder } from "../api/orders";
import { getErrorMessage } from "../api/client";
import { formatEventWhen, formatDateTime, formatPrice } from "../lib/format";
import { cancelRule } from "../lib/orderUi";
import PageState from "../components/PageState";
import Alert from "../components/Alert";
import StatusBadge from "../components/StatusBadge";
import TicketCard from "../components/TicketCard";
import "./Attendee.css";

const TABS = [
  { key: "upcoming", label: "Upcoming" },
  { key: "past", label: "Past" },
  { key: "orders", label: "Orders" },
];

// Tickets of one scope, grouped by event
function TicketsTab({ scope }) {
  const request = useCallback(() => fetchMyTickets(scope), [scope]);
  const { data, loading, error, reload } = useFetch(request);

  const groups = new Map();
  for (const ticket of data || []) {
    if (!groups.has(ticket.event.id)) groups.set(ticket.event.id, { event: ticket.event, tickets: [] });
    groups.get(ticket.event.id).tickets.push(ticket);
  }

  return (
    <div>
      <PageState loading={loading} error={error} onRetry={reload} />

      {data && data.length === 0 && (
        <div className="empty-box">
          <h2>{scope === "upcoming" ? "No upcoming tickets" : "No past tickets"}</h2>
          <p>{scope === "upcoming" ? "Find an event and get your first ticket." : "Tickets of finished events appear here."}</p>
          <Link to="/events" className="btn btn-primary btn-small">
            Browse events
          </Link>
        </div>
      )}

      {Array.from(groups.values()).map((group) => (
        <section className="event-group" key={group.event.id}>
          <h2>
            <Link to={"/events/" + group.event.id}>{group.event.title}</Link>
          </h2>
          <p className="event-group-sub">
            {formatEventWhen(group.event.startsAt, group.event.endsAt)} &middot; {group.event.venue}, {group.event.city}
          </p>
          <div className="ticket-grid" style={{ marginTop: 0 }}>
            {group.tickets.map((ticket) => (
              <TicketCard key={ticket.id} code={ticket.code} state={ticket.state} ticketTypeName={ticket.ticketType.name} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

// All orders, with cancel
function OrdersTab() {
  const { data: orders, loading, error, reload } = useFetch(fetchMyOrders);
  const [notice, setNotice] = useState({ type: "success", text: "" });
  const [busyId, setBusyId] = useState(null);

  const handleCancel = async (order) => {
    if (!window.confirm("Cancel order #" + order.id + "? The tickets will stop working.")) return;

    setBusyId(order.id);
    setNotice({ type: "success", text: "" });
    try {
      const result = await cancelOrder(order.id);
      setNotice({ type: "success", text: "Order #" + order.id + " cancelled. " + result.message });
    } catch (err) {
      setNotice({ type: "error", text: getErrorMessage(err) });
    } finally {
      setBusyId(null);
      reload();
    }
  };

  return (
    <div>
      <Alert type={notice.type} message={notice.text} />
      <PageState loading={loading} error={error} onRetry={reload} />

      {orders && orders.length === 0 && (
        <div className="empty-box">
          <h2>No orders yet</h2>
          <p>Your purchases will show up here.</p>
          <Link to="/events" className="btn btn-primary btn-small">
            Browse events
          </Link>
        </div>
      )}

      {(orders || []).map((order) => {
        const rule = cancelRule(order);
        return (
          <article className="card order-card" key={order.id}>
            <div className="order-card-head">
              <h3>
                <Link to={"/orders/" + order.id}>{order.event.title}</Link>
              </h3>
              <StatusBadge status={order.status} />
            </div>
            <p className="att-sub">
              Order #{order.id} &middot; {formatDateTime(order.createdAt)}
            </p>
            <p className="att-sub">{order.items.map((item) => item.quantity + " × " + item.ticketType.name).join(", ")}</p>
            <p>
              <strong>{order.totalCents === 0 ? "Free" : formatPrice(order.totalCents)}</strong>
            </p>

            <div className="order-card-actions">
              <Link to={"/orders/" + order.id} className="btn btn-primary btn-small">
                View tickets
              </Link>
              {order.status === "PAID" && (
                <button
                  type="button"
                  className="btn btn-outline btn-small"
                  disabled={!rule.allowed || busyId === order.id}
                  onClick={() => handleCancel(order)}
                >
                  {busyId === order.id ? "Cancelling..." : "Cancel order"}
                </button>
              )}
              {order.status === "PAID" && !rule.allowed && <span className="hint">{rule.reason}</span>}
            </div>
          </article>
        );
      })}
    </div>
  );
}

function MyTickets() {
  usePageTitle("My tickets");
  const [tab, setTab] = useState("upcoming");

  return (
    <div className="container att-page">
      <div className="att-head">
        <h1>My tickets</h1>
        <p className="att-sub">Show the QR code at the entrance. Each code works once.</p>
      </div>

      <div className="att-tabs" role="tablist" aria-label="Ticket views">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={tab === t.key}
            className={tab === t.key ? "att-tab att-tab-active" : "att-tab"}
            onClick={() => setTab(t.key)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "orders" ? <OrdersTab /> : <TicketsTab key={tab} scope={tab} />}
    </div>
  );
}

export default MyTickets;