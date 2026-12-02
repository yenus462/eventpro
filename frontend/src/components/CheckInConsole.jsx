import { useCallback, useEffect, useRef, useState } from "react";
import { useFetch } from "../hooks/useFetch";
import { fetchCheckInStats, checkInTicket } from "../api/organizer";
import { getErrorMessage } from "../api/client";
import { formatTime } from "../lib/format";
import { percent } from "../lib/formHelpers";
import QrScanner from "./QrScanner";
import AttendeesPanel from "./AttendeesPanel";
import PageState from "./PageState";
import "../pages/Dashboard.css";
import "./CheckInConsole.css";

const STATUS_LABEL = {
  OPEN: { text: "Check-in is open", tone: "good" },
  NOT_OPEN: { text: "Check-in opens 6 hours before the start", tone: "warn" },
  CLOSED: { text: "Check-in is closed", tone: "bad" },
};

// Everything for checking people in to one event.
// The parent gives this a new "key" when the event changes, so all numbers start fresh.
function CheckInConsole({ event }) {
  const [result, setResult] = useState(null);
  const [recent, setRecent] = useState([]);
  const [refreshKey, setRefreshKey] = useState(0);
  const [manual, setManual] = useState("");

  // Refs are used so the camera, which fires many times a second, can never start two requests at once
  const busyRef = useRef(false);
  const lastRef = useRef({ code: "", time: 0 });
  const idRef = useRef(0);

  const statsRequest = useCallback(() => fetchCheckInStats(event.id), [event.id]);
  const stats = useFetch(statsRequest);
  const reloadStats = stats.reload;

  // Refresh the numbers every 15 seconds, in case another phone is checking people in
  useEffect(() => {
    const timer = setInterval(reloadStats, 15000);
    return () => clearInterval(timer);
  }, [reloadStats]);

  const handleCode = useCallback(
    async (raw, { force = false } = {}) => {
      const code = String(raw).trim().toUpperCase();
      if (!code || busyRef.current) return;

      // The camera reads the same QR code many times. Ignore repeats for 4 seconds.
      const now = Date.now();
      if (!force && lastRef.current.code === code && now - lastRef.current.time < 4000) return;

      busyRef.current = true;
      lastRef.current = { code, time: now };

      let entry;
      try {
        const data = await checkInTicket(event.id, code);
        entry = {
          type: "ok",
          title: "Checked in",
          detail: data.ticket.attendee + " · " + data.ticket.ticketType,
          code,
        };
        if (navigator.vibrate) navigator.vibrate(120);
      } catch (err) {
        entry = { type: "error", title: "Not allowed", detail: getErrorMessage(err), code };
        if (navigator.vibrate) navigator.vibrate([80, 60, 80]);
      } finally {
        busyRef.current = false;
      }

      idRef.current += 1;
      const stamped = { ...entry, id: idRef.current, at: new Date().toISOString() };
      setResult(stamped);
      setRecent((previous) => [stamped, ...previous].slice(0, 8));

      if (entry.type === "ok") {
        reloadStats();
        setRefreshKey((k) => k + 1);
      }
    },
    [event.id, reloadStats]
  );

  const handleManual = (e) => {
    e.preventDefault();
    handleCode(manual, { force: true });
    setManual("");
  };

  const s = stats.data;
  const status = s ? STATUS_LABEL[s.checkInStatus] : null;

  return (
    <div>
      <div className="checkin-layout">
        <div className="panel">
          <h2>Scan a ticket</h2>
          <QrScanner onScan={(text) => handleCode(text)} />

          <form className="manual-form" onSubmit={handleManual}>
            <label htmlFor="manual-code">Or type the ticket code</label>
            <div className="manual-row">
              <input
                id="manual-code"
                type="text"
                placeholder="EP-XXXXXXXXXXXXXXXX"
                maxLength="30"
                autoComplete="off"
                autoCapitalize="characters"
                value={manual}
                onChange={(e) => setManual(e.target.value)}
              />
              <button type="submit" className="btn btn-primary" disabled={!manual.trim()}>
                Check in
              </button>
            </div>
          </form>

          {result && (
            <div className={"scan-result scan-" + result.type} role="status" aria-live="polite">
              <strong>{result.title}</strong>
              <span>{result.detail}</span>
              <small>{result.code}</small>
            </div>
          )}
        </div>

        <div>
          <div className="panel">
            <h2>Attendance</h2>
            <PageState loading={stats.loading} error={stats.error} onRetry={stats.reload} />

            {s && (
              <>
                <p className="attend-number">
                  {s.checkedIn} <span>of {s.totalTickets} checked in</span>
                </p>
                <div className="progress" aria-hidden="true">
                  <span style={{ width: Math.min(100, s.attendanceRate * 100) + "%" }} />
                </div>
                <p className="dash-sub" style={{ marginTop: 8 }}>
                  {s.remaining} still to arrive &middot; {percent(s.attendanceRate)} attendance
                  {s.cancelledTickets > 0 && " · " + s.cancelledTickets + " cancelled"}
                </p>
                <p style={{ marginTop: 10 }}>
                  <span className={"badge badge-" + status.tone}>{status.text}</span>
                </p>
              </>
            )}
          </div>

          <div className="panel">
            <h2 style={{ marginBottom: 12 }}>Recent scans</h2>
            {recent.length === 0 ? (
              <p className="dash-sub">Nothing scanned yet.</p>
            ) : (
              <ul className="list-plain">
                {recent.map((r) => (
                  <li key={r.id}>
                    <span>
                      <span className={"badge " + (r.type === "ok" ? "badge-good" : "badge-bad")}>{r.type === "ok" ? "OK" : "Refused"}</span>{" "}
                      {r.type === "ok" ? r.detail : r.detail}
                    </span>
                    <small>{formatTime(r.at)}</small>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>

      <AttendeesPanel eventId={event.id} refreshKey={refreshKey} onCheckIn={(code) => handleCode(code, { force: true })} />
    </div>
  );
}

export default CheckInConsole;