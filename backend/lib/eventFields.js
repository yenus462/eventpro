// What an event looks like when sent to the browser.
// Used by the public endpoints now, and by organizer endpoints later.

const ticketTypeSelect = {
  id: true,
  name: true,
  priceCents: true,
  capacity: true,
  sold: true,
  saleStart: true,
  saleEnd: true,
};

const eventSelect = {
  id: true,
  title: true,
  description: true,
  venue: true,
  city: true,
  imageUrl: true,
  startsAt: true,
  endsAt: true,
  status: true,
  category: { select: { id: true, name: true } },
  organizer: { select: { id: true, name: true } },
  ticketTypes: { select: ticketTypeSelect, orderBy: { priceCents: "asc" } },
};

// Adds remaining stock and "onSale" to a ticket type
function shapeTicketType(ticketType, now = new Date()) {
  const remaining = Math.max(ticketType.capacity - ticketType.sold, 0);
  const inWindow = now >= ticketType.saleStart && now <= ticketType.saleEnd;
  return {
    id: ticketType.id,
    name: ticketType.name,
    priceCents: ticketType.priceCents,
    capacity: ticketType.capacity,
    sold: ticketType.sold,
    remaining,
    saleStart: ticketType.saleStart,
    saleEnd: ticketType.saleEnd,
    onSale: inWindow && remaining > 0,
  };
}

// Turns a database event into the object we send
function shapeEvent(event, now = new Date()) {
  const ticketTypes = event.ticketTypes.map((t) => shapeTicketType(t, now));
  const prices = ticketTypes.map((t) => t.priceCents);
  const available = event.ticketTypes.reduce((sum, t) => sum + Math.max(t.capacity - t.sold, 0), 0);

  return {
    id: event.id,
    title: event.title,
    description: event.description,
    venue: event.venue,
    city: event.city,
    imageUrl: event.imageUrl,
    startsAt: event.startsAt,
    endsAt: event.endsAt,
    status: event.status,
    category: event.category,
    organizer: event.organizer,
    ticketTypes,
    minPriceCents: prices.length > 0 ? Math.min(...prices) : null,
    ticketsRemaining: available,
    soldOut: ticketTypes.length > 0 && available === 0,
  };
}

module.exports = { eventSelect, ticketTypeSelect, shapeEvent, shapeTicketType };