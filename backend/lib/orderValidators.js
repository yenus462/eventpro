const { parseId } = require("./validators");

// Rule 2: at most 10 tickets in one order
const MAX_TICKETS_PER_ORDER = 10;

// Checks the body of POST /api/orders:
// { eventId: 1, items: [{ ticketTypeId: 2, quantity: 3 }, ...] }
function validateOrder(body) {
  const errors = [];

  // typeof checks stop tricks such as true or [5] being read as the number 1 or 5
  const eventId = typeof body.eventId === "number" ? parseId(body.eventId) : null;
  if (!eventId) errors.push("A valid eventId is required.");

  const items = [];

  if (!Array.isArray(body.items) || body.items.length === 0) {
    errors.push("items must be a non-empty list.");
  } else if (body.items.length > MAX_TICKETS_PER_ORDER) {
    errors.push("An order can have at most " + MAX_TICKETS_PER_ORDER + " lines.");
  } else {
    const seen = new Set();
    let totalQuantity = 0;

    for (const item of body.items) {
      const ticketTypeId =
        item && typeof item.ticketTypeId === "number" ? parseId(item.ticketTypeId) : null;
      const quantity = item ? item.quantity : undefined;

      if (!ticketTypeId) {
        errors.push("Every item needs a valid ticketTypeId.");
        continue;
      }
      if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_TICKETS_PER_ORDER) {
        errors.push("quantity must be a whole number from 1 to " + MAX_TICKETS_PER_ORDER + ".");
        continue;
      }
      if (seen.has(ticketTypeId)) {
        errors.push("Each ticket type can appear only once. Combine the quantities.");
        continue;
      }

      seen.add(ticketTypeId);
      totalQuantity += quantity;
      items.push({ ticketTypeId, quantity });
    }

    if (totalQuantity > MAX_TICKETS_PER_ORDER) {
      errors.push("You can buy at most " + MAX_TICKETS_PER_ORDER + " tickets per order.");
    }
  }

  return { errors, values: { eventId, items } };
}

module.exports = { validateOrder, MAX_TICKETS_PER_ORDER };