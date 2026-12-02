import { useState } from "react";
import { createTicketType, updateTicketType, deleteTicketType } from "../api/organizer";
import { getErrorMessage } from "../api/client";
import { formatDateTime, formatPrice } from "../lib/format";
import { fromCents, fromLocalInput, toCents, toLocalInput } from "../lib/formHelpers";
import Alert from "./Alert";
import "../pages/Dashboard.css";

// Add or edit one ticket type. initial = null adds a new one.
function TicketTypeForm({ event, initial, onDone, onCancel }) {
  // After tickets are sold the price cannot change (buyers paid the old price)
  const locked = Boolean(initial && initial.sold > 0);

  const [name, setName] = useState(initial ? initial.name : "");
  const [price, setPrice] = useState(initial ? fromCents(initial.priceCents) : "");
  const [capacity, setCapacity] = useState(initial ? String(initial.capacity) : "");
  const [saleStart, setSaleStart] = useState(initial ? toLocalInput(initial.saleStart) : toLocalInput(new Date().toISOString()));
  const [saleEnd, setSaleEnd] = useState(toLocalInput(initial ? initial.saleEnd : event.endsAt));
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();

    const priceCents = locked ? initial.priceCents : toCents(price);
    const capacityNumber = Number(capacity);
    const start = fromLocalInput(saleStart);
    const end = fromLocalInput(saleEnd);

    // Quick checks. The server checks everything again.
    if (name.trim().length < 2) return setError("Please enter a ticket name.");
    if (priceCents === null) return setError("Please enter a price (0 for a free ticket).");
    if (!Number.isInteger(capacityNumber) || capacityNumber < 1) return setError("Capacity must be a whole number, 1 or more.");
    if (initial && capacityNumber < initial.sold) return setError("Capacity cannot be lower than the " + initial.sold + " tickets already sold.");
    if (!start || !end) return setError("Please choose when sales start and end.");
    if (new Date(end) <= new Date(start)) return setError("Sales must end after they start.");
    if (new Date(end) > new Date(event.endsAt)) return setError("Ticket sales cannot continue after the event ends.");

    setError("");
    setSubmitting(true);
    try {
      const body = { name: name.trim(), priceCents, capacity: capacityNumber, saleStart: start, saleEnd: end };
      if (initial) await updateTicketType(event.id, initial.id, body);
      else await createTicketType(event.id, body);
      onDone();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form className="panel" onSubmit={handleSubmit}>
      <h2>{initial ? "Edit " + initial.name : "Add a ticket type"}</h2>

      <div className="form-grid" style={{ marginTop: 14 }}>
        <div className="field">
          <label htmlFor="tt-name">Name</label>
          <input id="tt-name" type="text" maxLength="60" placeholder="General, VIP, Early bird..." value={name} onChange={(e) => setName(e.target.value)} required />
        </div>

        <div className="field">
          <label htmlFor="tt-price">Price</label>
          <input id="tt-price" type="number" min="0" step="0.01" value={locked ? fromCents(initial.priceCents) : price} onChange={(e) => setPrice(e.target.value)} disabled={locked} required />
          <span className="field-help">{locked ? "The price is locked because tickets were sold." : "Use 0 for a free ticket."}</span>
        </div>

        <div className="field">
          <label htmlFor="tt-capacity">Capacity</label>
          <input id="tt-capacity" type="number" min={initial ? Math.max(initial.sold, 1) : 1} max="100000" step="1" value={capacity} onChange={(e) => setCapacity(e.target.value)} required />
          {initial && <span className="field-help">{initial.sold} sold so far.</span>}
        </div>

        <div className="field">
          <label htmlFor="tt-start">Sales start</label>
          <input id="tt-start" type="datetime-local" value={saleStart} onChange={(e) => setSaleStart(e.target.value)} required />
        </div>

        <div className="field">
          <label htmlFor="tt-end">Sales end</label>
          <input id="tt-end" type="datetime-local" value={saleEnd} onChange={(e) => setSaleEnd(e.target.value)} required />
          <span className="field-help">Cannot be after the event ends.</span>
        </div>
      </div>

      <Alert type="error" message={error} />

      <div className="form-actions">
        <button type="submit" className="btn btn-primary btn-small" disabled={submitting}>
          {submitting ? "Saving..." : initial ? "Save ticket type" : "Add ticket type"}
        </button>
        <button type="button" className="btn btn-outline btn-small" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </form>
  );
}

// The list of ticket types of one event, with add, edit and delete
function TicketTypesManager({ event, onChanged }) {
  const [editing, setEditing] = useState(null); // null, "new", or a ticket type id
  const [notice, setNotice] = useState({ type: "success", text: "" });
  const [busy, setBusy] = useState(false);

  const cancelled = event.status === "CANCELLED";
  const editingType = typeof editing === "number" ? event.ticketTypes.find((t) => t.id === editing) : null;

  const handleDone = () => {
    setEditing(null);
    setNotice({ type: "success", text: "Ticket types saved." });
    onChanged();
  };

  const handleDelete = async (type) => {
    if (!window.confirm('Delete the ticket type "' + type.name + '"?')) return;
    setBusy(true);
    setNotice({ type: "success", text: "" });
    try {
      await deleteTicketType(event.id, type.id);
      setNotice({ type: "success", text: "Ticket type deleted." });
      onChanged();
    } catch (err) {
      setNotice({ type: "error", text: getErrorMessage(err) });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <div className="panel">
        <div className="panel-head">
          <h2>Ticket types</h2>
          {!cancelled && editing === null && (
            <button type="button" className="btn btn-primary btn-small" onClick={() => setEditing("new")}>
              Add ticket type
            </button>
          )}
        </div>

        <Alert type={notice.type} message={notice.text} />
        {cancelled && <p className="dash-sub">This event is cancelled, so its ticket types cannot be changed.</p>}

        {event.ticketTypes.length === 0 ? (
          <p className="dash-sub">No ticket types yet. Add at least one before you publish the event.</p>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Price</th>
                  <th>Sold</th>
                  <th>Sales window</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {event.ticketTypes.map((t) => (
                  <tr key={t.id}>
                    <td>
                      <strong>{t.name}</strong>
                      <span className="cell-sub">{t.onSale ? "On sale now" : t.remaining === 0 ? "Sold out" : "Not on sale now"}</span>
                    </td>
                    <td>{formatPrice(t.priceCents)}</td>
                    <td>
                      {t.sold} / {t.capacity}
                      <div className="progress" aria-hidden="true">
                        <span style={{ width: Math.min(100, (t.sold / t.capacity) * 100) + "%" }} />
                      </div>
                    </td>
                    <td>
                      {formatDateTime(t.saleStart)}
                      <span className="cell-sub">until {formatDateTime(t.saleEnd)}</span>
                    </td>
                    <td>
                      <div className="row-actions">
                        <button type="button" className="btn btn-outline btn-small" disabled={cancelled || busy} onClick={() => setEditing(t.id)}>
                          Edit
                        </button>
                        <button
                          type="button"
                          className="btn btn-outline btn-small"
                          disabled={cancelled || busy || t.sold > 0}
                          title={t.sold > 0 ? "Tickets were sold, so this type cannot be deleted." : "Delete this ticket type"}
                          onClick={() => handleDelete(t)}
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {editing === "new" && <TicketTypeForm key="new" event={event} initial={null} onDone={handleDone} onCancel={() => setEditing(null)} />}
      {editingType && <TicketTypeForm key={editingType.id} event={event} initial={editingType} onDone={handleDone} onCancel={() => setEditing(null)} />}
    </div>
  );
}

export default TicketTypesManager;