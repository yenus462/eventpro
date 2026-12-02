// Rules the interface uses to guide buyers. The server enforces them again.
export const CANCEL_CUTOFF_HOURS = 24;
export const MAX_TICKETS_PER_ORDER = 10;

// VALID, USED, EXPIRED or CANCELLED, for a ticket inside an order
export function ticketStateOf(order, ticket, now = new Date()) {
  if (order.status === "CANCELLED" || order.event.status === "CANCELLED") return "CANCELLED";
  if (ticket.checkedInAt) return "USED";
  if (new Date(order.event.endsAt) <= now) return "EXPIRED";
  return "VALID";
}

// Can this order still be cancelled? Returns { allowed, reason }
export function cancelRule(order, now = new Date()) {
  if (order.status !== "PAID") return { allowed: false, reason: "This order is already cancelled." };
  if (order.tickets.some((t) => t.checkedInAt)) {
    return { allowed: false, reason: "Some tickets were already used." };
  }
  // If the organizer cancelled the event, buyers may always cancel
  if (order.event.status === "CANCELLED") return { allowed: true, reason: "" };

  const msLeft = new Date(order.event.startsAt).getTime() - now.getTime();
  if (msLeft <= CANCEL_CUTOFF_HOURS * 60 * 60 * 1000) {
    return { allowed: false, reason: "Orders can be cancelled until " + CANCEL_CUTOFF_HOURS + " hours before the event starts." };
  }
  return { allowed: true, reason: "" };
}