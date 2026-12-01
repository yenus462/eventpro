// What a ticket looks like when sent to the browser.
// It never contains the buyer's email or any password data.

const ticketSelect = {
  id: true,
  code: true,
  checkedInAt: true,
  createdAt: true,
  ticketType: { select: { id: true, name: true, priceCents: true } },
  order: {
    select: {
      id: true,
      status: true,
      event: {
        select: {
          id: true,
          title: true,
          venue: true,
          city: true,
          imageUrl: true,
          startsAt: true,
          endsAt: true,
          status: true,
        },
      },
    },
  },
};

// CANCELLED: order or event cancelled. USED: checked in. EXPIRED: event over. VALID: otherwise.
function ticketState(ticket, now = new Date()) {
  if (ticket.order.status === "CANCELLED" || ticket.order.event.status === "CANCELLED") return "CANCELLED";
  if (ticket.checkedInAt) return "USED";
  if (ticket.order.event.endsAt <= now) return "EXPIRED";
  return "VALID";
}

function shapeTicket(ticket, now = new Date()) {
  return {
    id: ticket.id,
    code: ticket.code,
    state: ticketState(ticket, now),
    checkedInAt: ticket.checkedInAt,
    createdAt: ticket.createdAt,
    ticketType: ticket.ticketType,
    orderId: ticket.order.id,
    orderStatus: ticket.order.status,
    event: ticket.order.event,
  };
}

module.exports = { ticketSelect, shapeTicket, ticketState };