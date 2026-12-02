const pad = (n) => String(n).padStart(2, "0");

// Date-time inputs use the visitor's local time. The API wants UTC text.

// "2026-12-18T15:00:00.000Z" becomes "2026-12-18T18:00" (local) for an input
export function toLocalInput(iso) {
  const d = new Date(iso);
  return (
    d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()) + "T" + pad(d.getHours()) + ":" + pad(d.getMinutes())
  );
}

// "2026-12-18T18:00" (local) becomes "2026-12-18T15:00:00.000Z", or null when empty or invalid
export function fromLocalInput(value) {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

// "15.50" becomes 1550. Returns null when the text is not a valid price.
export function toCents(text) {
  const number = Number(text);
  if (String(text).trim() === "" || Number.isNaN(number) || number < 0) return null;
  return Math.round(number * 100);
}

// 1550 becomes "15.50"
export function fromCents(cents) {
  return (cents / 100).toFixed(2);
}

// 0.857 becomes "85.7%"
export function percent(rate) {
  return Math.round(rate * 1000) / 10 + "%";
}