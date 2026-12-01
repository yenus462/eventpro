const prisma = require("../lib/prisma");
const { readDays, windowStart, buildSalesByDay, ratio } = require("../lib/analytics");

// Turns groupBy rows into { KEY: count, ..., total }
function toCounts(rows, field, keys) {
  const counts = {};
  for (const key of keys) counts[key] = 0;
  for (const row of rows) counts[row[field]] = row._count._all;
  counts.total = keys.reduce((sum, key) => sum + counts[key], 0);
  return counts;
}

// GET /api/admin/stats   (optional: ?days=30)
async function platformStats(req, res) {
  const days = readDays(req.query.days);
  const since = windowStart(days);
  const now = new Date();

  const [userRows, eventRows, orderRows, soldAgg, revenueRows, totalTickets, checkedIn, upcomingEvents, recentOrders] =
    await Promise.all([
      prisma.user.groupBy({ by: ["role"], _count: { _all: true } }),
      prisma.event.groupBy({ by: ["status"], _count: { _all: true } }),
      prisma.order.groupBy({ by: ["status"], _count: { _all: true }, _sum: { totalCents: true } }),
      prisma.ticketType.aggregate({ _sum: { sold: true } }),
      // 64-bit math, so huge capacities and prices cannot overflow
      prisma.$queryRaw`SELECT COALESCE(SUM("sold"::bigint * "priceCents"), 0)::float8 AS "revenue" FROM "TicketType"`,
      prisma.ticket.count({ where: { order: { status: "PAID" } } }),
      prisma.ticket.count({ where: { checkedInAt: { not: null }, order: { status: "PAID" } } }),
      prisma.event.count({ where: { status: "PUBLISHED", endsAt: { gte: now } } }),
      prisma.order.findMany({
        where: { status: "PAID", createdAt: { gte: since } },
        select: { createdAt: true, totalCents: true, _count: { select: { tickets: true } } },
      }),
    ]);

  const orders = toCounts(orderRows, "status", ["PAID", "CANCELLED"]);
  const cancelledRow = orderRows.find((r) => r.status === "CANCELLED");

  res.json({
    stats: {
      users: toCounts(userRows, "role", ["ATTENDEE", "ORGANIZER", "ADMIN"]),
      events: toCounts(eventRows, "status", ["DRAFT", "PUBLISHED", "CANCELLED"]),
      upcomingEvents,
      orders,
      ticketsSold: soldAgg._sum.sold || 0,
      revenueCents: Number(revenueRows[0].revenue),
      refundedCents: cancelledRow ? cancelledRow._sum.totalCents || 0 : 0,
      checkedIn,
      attendanceRate: ratio(checkedIn, totalTickets),
      days,
      salesByDay: buildSalesByDay(recentOrders, days),
    },
  });
}

module.exports = { platformStats };