import { useState } from "react";
import { fetchTicketQr } from "../api/tickets";
import { getErrorMessage } from "../api/client";
import { formatEventWhen } from "../lib/format";
import StatusBadge from "./StatusBadge";
import Alert from "./Alert";
import "./TicketCard.css";

// One ticket with a button that loads its QR code.
// event is optional: pass it to show the event title, date and venue on the card.
function TicketCard({ code, state, ticketTypeName, event }) {
  const [qr, setQr] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const toggleQr = async () => {
    if (qr) {
      setQr("");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const data = await fetchTicketQr(code);
      setQr(data.qrDataUrl);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <article className={"tcard tcard-" + state.toLowerCase()}>
      <div className="tcard-info">
        {event && <h3>{event.title}</h3>}
        {event && <p className="tcard-meta">{formatEventWhen(event.startsAt, event.endsAt)}</p>}
        {event && (
          <p className="tcard-meta">
            {event.venue}, {event.city}
          </p>
        )}
        <p className="tcard-type">
          <strong>{ticketTypeName}</strong> <StatusBadge status={state} />
        </p>
        <p className="tcard-code">{code}</p>
        {state === "USED" && <p className="tcard-meta">This ticket was already used at the door.</p>}
        {state === "CANCELLED" && <p className="tcard-meta">This ticket was cancelled and cannot be used.</p>}
      </div>

      <div className="tcard-qr">
        {qr && (
          <>
            <img src={qr} alt={"QR code for ticket " + code} width="200" height="200" />
            <a className="btn btn-outline btn-small" href={qr} download={code + ".png"}>
              Download QR
            </a>
          </>
        )}
        {state !== "CANCELLED" && (
          <button type="button" className="btn btn-primary btn-small" onClick={toggleQr} disabled={loading}>
            {loading ? "Loading..." : qr ? "Hide QR code" : "Show QR code"}
          </button>
        )}
        <Alert type="error" message={error} />
      </div>
    </article>
  );
}

export default TicketCard;