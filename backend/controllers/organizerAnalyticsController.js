const prisma = require("../lib/prisma");
const { findOwnEventOrThrow } = require("../lib/ownEvent");
const { readDays, windowStart, buildSalesByDay, ratio } = require("../lib/analytics");

const ordersWithTickets = { createdAt: true, totalCents: true, _count: { select: { tickets: true } } };

// GET /api/organizer/events/:id/analytics   (optional: ?days=30)
async function eventAnalytics(req, res) {
  const event = await findOwnEventOrThrow(req);
  const days = readDays(req.query.days);
  const since = windowStart(days);

  const [ticketTypes, paidOrders, cancelled, recentOrders, totalTickets, checkedIn] = await Promise.all([
    prisma.ticketType.findMany({
      where: { eventId: event.id },
      orderBy: { id: "asc" },
      select: { id: true, name: true, priceCents: true, capacity: true, sold: true },
    }),
    prisma.order.count({ where: { eventId: event.id, status: "PAID" } }),
    prisma.order.aggregate({
      where: { eventId: event.id, status: "CANCELLED" },
      _count: { _all: true },
      _sum: { totalCents: true },
    }),
    prisma.order.findMany({
      where: { eventId: event.id, status: "PAID", createdAt: { gte: since } },
      select: ordersWithTickets,
    }),
    prisma.ticket.count({ where: { order: { eventId: event.id, status: "PAID" } } }),
    prisma.ticket.count({ where: { checkedInAt: { not: null }, order: { eventId: event.id, status: "PAID" } } }),
  ]);

  const types = ticketTypes.map((t) => ({
    id: t.id,
    name: t.name,
    priceCents: t.priceCents,
    capacity: t.capacity,
    sold: t.sold,
    remaining: Math.max(t.capacity - t.sold, 0),
    revenueCents: t.sold * t.priceCents,
    soldRate: ratio(t.sold, t.capacity),
  }));

  const ticketsSold = types.reduce((sum, t) => sum + t.sold, 0);
  const capacity = types.reduce((sum, t) => sum + t.capacity, 0);
  const revenueCents = types.reduce((sum, t) => sum + t.revenueCents, 0);

  res.json({
    event: {
      id: event.id,
      title: event.title,
      status: event.status,
      startsAt: event.startsAt,
      endsAt: event.endsAt,
    },
    summary: {
      ticketsSold,
      capacity,
      sellThroughRate: ratio(ticketsSold, capacity),
      revenueCents,
      paidOrders,
      averageOrderCents: paidOrders > 0 ? Math.round(revenueCents / paidOrders) : 0,
      cancelledOrders: cancelled._count._all,
      refundedCents: cancelled._sum.totalCents || 0,
      checkedIn,
      attendanceRate: ratio(checkedIn, totalTickets),
    },
    ticketTypes: types,
    days,
    salesByDay: buildSalesByDay(recentOrders, days),
  });
}

// GET /api/organizer/stats   (optional: ?days=30)
async function organizerStats(req, res) {
  const days = readDays(req.query.days);
  const since = windowStart(days);
  const mine = { organizerId: req.user.id };
  const now = new Date();

  const [events, paidOrders, cancelled, recentOrders, totalTickets, checkedIn] = await Promise.all([
    prisma.event.findMany({
      where: mine,
      select: {
        id: true,
        title: true,
        status: true,
        startsAt: true,
        endsAt: true,
        ticketTypes: { select: { capacity: true, sold: true, priceCents: true } },
      },
    }),
    prisma.order.count({ where: { status: "PAID", event: mine } }),
    prisma.order.aggregate({
      where: { status: "CANCELLED", event: mine },
      _count: { _all: true },
      _sum: { totalCents: true },
    }),
    prisma.order.findMany({
      where: { status: "PAID", event: mine, createdAt: { gte: since } },
      select: ordersWithTickets,
    }),
    prisma.ticket.count({ where: { order: { status: "PAID", event: mine } } }),
    prisma.ticket.count({ where: { checkedInAt: { not: null }, order: { status: "PAID", event: mine } } }),
  ]);

  const eventCounts = { DRAFT: 0, PUBLISHED: 0, CANCELLED: 0, total: events.length };
  let ticketsSold = 0;
  let capacity = 0;
  let revenueCents = 0;
  let upcomingEvents = 0;

  const perEvent = events.map((e) => {
    eventCounts[e.status] += 1;
    if (e.status === "PUBLISHED" && e.endsAt > now) upcomingEvents += 1;

    const sold = e.ticketTypes.reduce((sum, t) => sum + t.sold, 0);
    const cap = e.ticketTypes.reduce((sum, t) => sum + t.capacity, 0);
    const revenue = e.ticketTypes.reduce((sum, t) => sum + t.sold * t.priceCents, 0);
    ticketsSold += sold;
    capacity += cap;
    revenueCents += revenue;

    return { id: e.id, title: e.title, status: e.status, startsAt: e.startsAt, ticketsSold: sold, revenueCents: revenue };
  });

  const topEvents = perEvent
    .filter((e) => e.revenueCents > 0)
    .sort((a, b) => b.revenueCents - a.revenueCents || a.id - b.id)
    .slice(0, 5);

  res.json({
    stats: {
      events: eventCounts,
      upcomingEvents,
      ticketsSold,
      capacity,
      sellThroughRate: ratio(ticketsSold, capacity),
      revenueCents,
      paidOrders,
      cancelledOrders: cancelled._count._all,
      refundedCents: cancelled._sum.totalCents || 0,
      checkedIn,
      attendanceRate: ratio(checkedIn, totalTickets),
      topEvents,
      days,
      salesByDay: buildSalesByDay(recentOrders, days),
    },
  });
}

module.exports = { eventAnalytics, organizerStats };