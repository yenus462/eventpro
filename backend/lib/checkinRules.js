// Check-in opens this many hours before the event starts, and closes when it ends
const CHECKIN_OPENS_HOURS_BEFORE = 6;

// Returns "NOT_OPEN", "OPEN" or "CLOSED"
function checkInWindow(event, now = new Date()) {
  const opensAt = event.startsAt.getTime() - CHECKIN_OPENS_HOURS_BEFORE * 60 * 60 * 1000;
  if (now.getTime() < opensAt) return "NOT_OPEN";
  if (now.getTime() > event.endsAt.getTime()) return "CLOSED";
  return "OPEN";
}

module.exports = { CHECKIN_OPENS_HOURS_BEFORE, checkInWindow };