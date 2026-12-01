const prisma = require("../lib/prisma");
const AppError = require("../lib/AppError");
const { parseId } = require("../lib/validators");
const { readPagination, pageInfo } = require("../lib/pagination");

const STATUSES = ["DRAFT", "PUBLISHED", "CANCELLED"];

// What an admin sees about an event
const adminEventSelect = {
  id: true,
  title: true,
  venue: true,
  city: true,
  startsAt: true,
  endsAt: true,
  status: true,
  createdAt: true,
  category: { select: { id: true, name: true } },
  organizer: { select: { id: true, name: true, email: true } },
  ticketTypes: { select: { capacity: true, sold: true, priceCents: true } },
  _count: { select: { orders: true } },
};

function shape(event) {
  const { ticketTypes, _count, ...rest } = event;
  return {
    ...rest,
    capacity: ticketTypes.reduce((sum, t) => sum + t.capacity, 0),
    ticketsSold: ticketTypes.reduce((sum, t) => sum + t.sold, 0),
    revenueCents: ticketTypes.reduce((sum, t) => sum + t.sold * t.priceCents, 0),
    orderCount: _count.orders,
  };
}

// GET /api/admin/events   (optional: ?status= &categoryId= &organizerId= &search= &page= &pageSize=)
async function listEvents(req, res) {
  const q = req.query;
  const where = {};

  if (q.status !== undefined) {
    if (!STATUSES.includes(q.status)) throw new AppError("status must be DRAFT, PUBLISHED or CANCELLED.", 400);
    where.status = q.status;
  }

  if (q.categoryId !== undefined) {
    const categoryId = parseId(q.categoryId);
    if (!categoryId) throw new AppError("categoryId must be a positive whole number.", 400);
    where.categoryId = categoryId;
  }

  if (q.organizerId !== undefined) {
    const organizerId = parseId(q.organizerId);
    if (!organizerId) throw new AppError("organizerId must be a positive whole number.", 400);
    where.organizerId = organizerId;
  }

  if (q.search !== undefined) {
    const search = typeof q.search === "string" ? q.search.trim() : "";
    if (search.length > 100) throw new AppError("search is too long (maximum 100 characters).", 400);
    if (search !== "") {
      where.OR = [
        { title: { contains: search, mode: "insensitive" } },
        { city: { contains: search, mode: "insensitive" } },
        { organizer: { name: { contains: search, mode: "insensitive" } } },
        { organizer: { email: { contains: search, mode: "insensitive" } } },
      ];
    }
  }

  const { page, pageSize, skip, take } = readPagination(q, 10, 50);

  const [total, rows] = await prisma.$transaction([
    prisma.event.count({ where }),
    prisma.event.findMany({
      where,
      orderBy: [{ startsAt: "desc" }, { id: "desc" }],
      skip,
      take,
      select: adminEventSelect,
    }),
  ]);

  res.json({ events: rows.map(shape), pagination: pageInfo(page, pageSize, total) });
}

// PATCH /api/admin/events/:id/status   body: { "action": "unpublish" | "cancel" }
async function moderateEvent(req, res) {
  const id = parseId(req.params.id);
  if (!id) throw new AppError("Event id must be a positive whole number.", 400);

  const action = (req.body || {}).action;
  if (action !== "unpublish" && action !== "cancel") {
    throw new AppError("action must be unpublish or cancel.", 400);
  }

  const event = await prisma.event.findUnique({ where: { id }, select: { id: true, status: true } });
  if (!event) throw new AppError("Event not found.", 404);

  if (action === "unpublish") {
    if (event.status !== "PUBLISHED") throw new AppError("Only a published event can be unpublished.", 409);
    await prisma.event.update({ where: { id }, data: { status: "DRAFT" } });
  } else {
    if (event.status === "CANCELLED") throw new AppError("The event is already cancelled.", 409);
    await prisma.event.update({ where: { id }, data: { status: "CANCELLED" } });
  }

  const updated = await prisma.event.findUnique({ where: { id }, select: adminEventSelect });
  res.json({ event: shape(updated) });
}

module.exports = { listEvents, moderateEvent };