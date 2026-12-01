const AppError = require("./AppError");

const DAY_MS = 24 * 60 * 60 * 1000;

// "2026-12-01" for a Date (UTC)
function dayKey(date) {
  return date.toISOString().slice(0, 10);
}

// Reads ?days= (1 to 90, default 30)
function readDays(value, fallback = 30) {
  if (value === undefined) return fallback;
  const number = Number(value);
  if (!Number.isInteger(number) || number < 1 || number > 90) {
    throw new AppError("days must be a whole number from 1 to 90.", 400);
  }
  return number;
}

// Midnight (UTC) of the first day in a window of N days that ends today
function windowStart(days, now = new Date()) {
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  start.setUTCDate(start.getUTCDate() - (days - 1));
  return start;
}

// orders: [{ createdAt, totalCents, _count: { tickets } }]
// Returns one row per day, oldest first, with zeros for quiet days
function buildSalesByDay(orders, days, now = new Date()) {
  const start = windowStart(days, now);
  const rows = [];
  const byDay = new Map();

  for (let i = 0; i < days; i++) {
    const row = { day: dayKey(new Date(start.getTime() + i * DAY_MS)), orders: 0, tickets: 0, revenueCents: 0 };
    rows.push(row);
    byDay.set(row.day, row);
  }

  for (const order of orders) {
    const row = byDay.get(dayKey(order.createdAt));
    if (!row) continue;
    row.orders += 1;
    row.tickets += order._count.tickets;
    row.revenueCents += order.totalCents;
  }

  return rows;
}

// part / whole, rounded to 3 decimals, and 0 when the whole is 0
function ratio(part, whole) {
  return whole > 0 ? Math.round((part / whole) * 1000) / 1000 : 0;
}

module.exports = { dayKey, readDays, windowStart, buildSalesByDay, ratio };