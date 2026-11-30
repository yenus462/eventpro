// What an order looks like when sent to the browser.
// It contains no user details. Tasks 8 and 9 reuse it.

const orderSelect = {
  id: true,
  status: true,
  totalCents: true,
  createdAt: true,
  cancelledAt: true,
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
  items: {
    select: {
      id: true,
      quantity: true,
      unitPriceCents: true,
      ticketType: { select: { id: true, name: true } },
    },
    orderBy: { id: "asc" },
  },
  tickets: {
    select: {
      id: true,
      code: true,
      checkedInAt: true,
      ticketType: { select: { id: true, name: true } },
    },
    orderBy: { id: "asc" },
  },
};

module.exports = { orderSelect };