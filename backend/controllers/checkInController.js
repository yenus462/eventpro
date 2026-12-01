const prisma = require("../lib/prisma");
const AppError = require("../lib/AppError");
const { findOwnEventOrThrow } = require("../lib/ownEvent");
const { readCode } = require("../lib/ticketCode");
const { readPagination, pageInfo } = require("../lib/pagination");
const { checkInWindow, CHECKIN_OPENS_HOURS_BEFORE } = require("../lib/checkinRules");

// POST /api/organizer/events/:id/check-in   body: { "code": "EP-..." }
async function checkIn(req, res) {
  const event = await findOwnEventOrThrow(req);
  const code = readCode((req.body || {}).code);

  if (event.status === "CANCELLED") throw new AppError("This event was cancelled.", 409);
  if (event.status !== "PUBLISHED") throw new AppError("Only published events accept check-in.", 409);

  const windowState = checkInWindow(event);
  if (windowState === "NOT_OPEN") {
    throw new AppError("Check-in opens " + CHECKIN_OPENS_HOURS_BEFORE + " hours before the event starts.", 409);
  }
  if (windowState === "CLOSED") {
    throw new AppError("The event has ended. Check-in is closed.", 409);
  }

  // Only tickets of THIS event count. A ticket of another event is "not found" here.
  const ticket = await prisma.ticket.findFirst({
    where: { code, order: { eventId: event.id } },
    select: {
      id: true,
      code: true,
      checkedInAt: true,
      ticketType: { select: { name: true } },
      order: { select: { status: true, user: { select: { name: true } } } },
    },
  });
  if (!ticket) throw new AppError("Ticket not found for this event.", 404);

  if (ticket.order.status === "CANCELLED") {
    throw new AppError("This ticket was cancelled and is not valid.", 409);
  }
  if (ticket.checkedInAt) {
    throw new AppError("This ticket was already used at " + ticket.checkedInAt.toISOString() + ".", 409);
  }

  // THE GUARD (rule 4): the ticket is marked used only if it is still unused.
  // If two phones scan at the same instant, the database lets only one of them change the row.
  const checkedInAt = new Date();
  const changed = await prisma.ticket.updateMany({
    where: { id: ticket.id, checkedInAt: null, order: { status: "PAID" } },
    data: { checkedInAt },
  });
  if (changed.count !== 1) {
    throw new AppError("This ticket was just used or cancelled.", 409);
  }

  res.json({
    result: "CHECKED_IN",
    ticket: {
      code: ticket.code,
      ticketType: ticket.ticketType.name,
      attendee: ticket.order.user.name,
      checkedInAt,
    },
  });
}

// GET /api/organizer/events/:id/check-in/stats
async function checkInStats(req, res) {
  const event = await findOwnEventOrThrow(req);

  const [totalTickets, checkedIn, cancelledTickets] = await Promise.all([
    prisma.ticket.count({ where: { order: { eventId: event.id, status: "PAID" } } }),
    prisma.ticket.count({ where: { checkedInAt: { not: null }, order: { eventId: event.id, status: "PAID" } } }),
    prisma.ticket.count({ where: { order: { eventId: event.id, status: "CANCELLED" } } }),
  ]);

  res.json({
    stats: {
      totalTickets,
      checkedIn,
      remaining: totalTickets - checkedIn,
      cancelledTickets,
      attendanceRate: totalTickets > 0 ? Math.round((checkedIn / totalTickets) * 1000) / 1000 : 0,
      checkInStatus: checkInWindow(event),
    },
  });
}

// GET /api/organizer/events/:id/attendees   (optional: ?state= &search= &page= &pageSize=)
async function listAttendees(req, res) {
  const event = await findOwnEventOrThrow(req);
  const q = req.query;

  const order = { eventId: event.id };
  const where = { order };

  if (q.state !== undefined) {
    if (q.state === "valid") {
      where.checkedInAt = null;
      order.status = "PAID";
    } else if (q.state === "used") {
      where.checkedInAt = { not: null };
      order.status = "PAID";
    } else if (q.state === "cancelled") {
      order.status = "CANCELLED";
    } else {
      throw new AppError("state must be valid, used or cancelled.", 400);
    }
  }

  if (q.search !== undefined) {
    const search = typeof q.search === "string" ? q.search.trim() : "";
    if (search.length > 100) throw new AppError("search is too long (maximum 100 characters).", 400);
    if (search !== "") {
      where.OR = [
        { code: { contains: search, mode: "insensitive" } },
        { order: { user: { name: { contains: search, mode: "insensitive" } } } },
        { order: { user: { email: { contains: search, mode: "insensitive" } } } },
      ];
    }
  }

  const { page, pageSize, skip, take } = readPagination(q, 20, 100);

  const [total, rows] = await prisma.$transaction([
    prisma.ticket.count({ where }),
    prisma.ticket.findMany({
      where,
      orderBy: { id: "asc" },
      skip,
      take,
      select: {
        id: true,
        code: true,
        checkedInAt: true,
        ticketType: { select: { name: true } },
        order: { select: { id: true, status: true, user: { select: { name: true, email: true } } } },
      },
    }),
  ]);

  const attendees = rows.map((t) => {
    let state = "VALID";
    if (event.status === "CANCELLED" || t.order.status === "CANCELLED") state = "CANCELLED";
    else if (t.checkedInAt) state = "USED";

    return {
      id: t.id,
      code: t.code,
      state,
      checkedInAt: t.checkedInAt,
      ticketType: t.ticketType.name,
      attendee: { name: t.order.user.name, email: t.order.user.email },
      orderId: t.order.id,
    };
  });

  res.json({ attendees, pagination: pageInfo(page, pageSize, total) });
}

module.exports = { checkIn, checkInStats, listAttendees };