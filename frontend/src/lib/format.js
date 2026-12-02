// Money, dates and sale labels. Prices are stored as whole cents (1500 = 15.00).
// Change CURRENCY to show another currency symbol or code.
export const CURRENCY = "ETB";

export function formatPrice(cents) {
  if (cents === 0) return "Free";
  const amount = (cents / 100).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  return CURRENCY + " " + amount;
}

// Dates are shown in the visitor's own time zone
export function formatDate(iso) {
  return new Date(iso).toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function formatTime(iso) {
  return new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
}

export function formatDateTime(iso) {
  return formatDate(iso) + ", " + formatTime(iso);
}

// "Fri, 18 Dec 2026, 15:00 to 20:00"  or two full dates when the event spans days
export function formatEventWhen(startsAt, endsAt) {
  const start = new Date(startsAt);
  const end = new Date(endsAt);
  if (start.toDateString() === end.toDateString()) {
    return formatDate(startsAt) + ", " + formatTime(startsAt) + " to " + formatTime(endsAt);
  }
  return formatDateTime(startsAt) + " to " + formatDateTime(endsAt);
}

// What to show next to a ticket type: { label, tone }. tone is good, warn, bad or muted.
export function saleStatus(ticketType, now = new Date()) {
  if (ticketType.remaining <= 0) return { label: "Sold out", tone: "bad" };
  if (now < new Date(ticketType.saleStart)) {
    return { label: "Sales start " + formatDate(ticketType.saleStart), tone: "warn" };
  }
  if (now > new Date(ticketType.saleEnd)) return { label: "Sales ended", tone: "muted" };
  if (ticketType.remaining <= 10) return { label: "Only " + ticketType.remaining + " left", tone: "warn" };
  return { label: "On sale", tone: "good" };
}
