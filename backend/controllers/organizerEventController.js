const prisma = require("../lib/prisma");
const AppError = require("../lib/AppError");
const { parseId } = require("../lib/validators");
const { validateEvent, validateTicketType } = require("../lib/eventValidators");
const { eventSelect, shapeEvent } = require("../lib/eventFields");

// Organizer view: the public fields plus sales numbers
const organizerSelect = {
  ...eventSelect,
  createdAt: true,
  _count: { select: { orders: true } },
};

function shapeOrganizerEvent(event) {
  const { _count, ...rest } = event;
  const shaped = shapeEvent(rest);
  const ticketsSold = event.ticketTypes.reduce((sum, t) => sum + t.sold, 0);
  const revenueCents = event.ticketTypes.reduce((sum, t) => sum + t.sold * t.priceCents, 0);
  return { ...shaped, createdAt: event.createdAt, ticketsSold, revenueCents, orderCount: _count.orders };
}

function requireId(value, label) {
  const id = parseId(value);
  if (!id) throw new AppError(label + " must be a positive whole number.", 400);
  return id;
}

// Rule 6: loads an event only if it belongs to the logged-in organizer
async function findOwnEvent(req) {
  const id = requireId(req.params.id, "Event id");
  const event = await prisma.event.findFirst({
    where: { id, organizerId: req.user.id },
    select: { id: true, status: true, startsAt: true, endsAt: true },
  });
  if (!event) throw new AppError("Event not found.", 404);
  return event;
}

function assertNotCancelled(event) {
  if (event.status === "CANCELLED") {
    throw new AppError("A cancelled event cannot be changed.", 409);
  }
}

async function requireCategory(categoryId) {
  const category = await prisma.category.findUnique({ where: { id: categoryId }, select: { id: true } });
  if (!category) throw new AppError("Category not found.", 400);
}

async function loadFull(id) {
  const event = await prisma.event.findUnique({ where: { id }, select: organizerSelect });
  return shapeOrganizerEvent(event);
}

// GET /api/organizer/events
async function listMyEvents(req, res) {
  const rows = await prisma.event.findMany({
    where: { organizerId: req.user.id },
    orderBy: { startsAt: "desc" },
    select: organizerSelect,
  });
  res.json({ events: rows.map(shapeOrganizerEvent) });
}

// GET /api/organizer/events/:id
async function getMyEvent(req, res) {
  const own = await findOwnEvent(req);
  res.json({ event: await loadFull(own.id) });
}

// POST /api/organizer/events
async function createEvent(req, res) {
  const { errors, values } = validateEvent(req.body || {});
  if (errors.length > 0) throw new AppError(errors.join(" "), 400);

  await requireCategory(values.categoryId);

  const event = await prisma.event.create({
    data: { ...values, status: "DRAFT", organizerId: req.user.id },
    select: { id: true },
  });

  res.status(201).json({ event: await loadFull(event.id) });
}

// PUT /api/organizer/events/:id
async function updateEvent(req, res) {
  const own = await findOwnEvent(req);
  assertNotCancelled(own);

  const { errors, values } = validateEvent(req.body || {});
  if (errors.length > 0) throw new AppError(errors.join(" "), 400);
  await requireCategory(values.categoryId);

  // Ticket sales must still fit inside the (possibly changed) event time
  const lateSales = await prisma.ticketType.count({
    where: { eventId: own.id, saleEnd: { gt: values.endsAt } },
  });
  if (lateSales > 0) {
    throw new AppError("Some ticket types sell after the new end time. Edit those ticket types first.", 409);
  }

  await prisma.event.update({ where: { id: own.id }, data: values });
  res.json({ event: await loadFull(own.id) });
}

// PATCH /api/organizer/events/:id/status   body: { "action": "publish" | "unpublish" | "cancel" }
async function changeStatus(req, res) {
  const own = await findOwnEvent(req);
  const action = (req.body || {}).action;

  if (!["publish", "unpublish", "cancel"].includes(action)) {
    throw new AppError("action must be publish, unpublish or cancel.", 400);
  }
  assertNotCancelled(own);

  if (action === "publish") {
    if (own.status === "PUBLISHED") throw new AppError("The event is already published.", 409);
    if (own.startsAt <= new Date()) throw new AppError("An event that already started cannot be published.", 409);

    const typeCount = await prisma.ticketType.count({ where: { eventId: own.id } });
    if (typeCount === 0) throw new AppError("Add at least one ticket type before publishing.", 409);

    await prisma.event.update({ where: { id: own.id }, data: { status: "PUBLISHED" } });
  } else if (action === "unpublish") {
    if (own.status !== "PUBLISHED") throw new AppError("Only a published event can be unpublished.", 409);

    // Unpublishing hides the event, so it is only safe while nothing has been sold
    const sold = await prisma.ticketType.aggregate({ where: { eventId: own.id }, _sum: { sold: true } });
    if ((sold._sum.sold || 0) > 0) {
      throw new AppError("Tickets were already sold. Cancel the event instead of unpublishing it.", 409);
    }
    await prisma.event.update({ where: { id: own.id }, data: { status: "DRAFT" } });
  } else {
    await prisma.event.update({ where: { id: own.id }, data: { status: "CANCELLED" } });
  }

  res.json({ event: await loadFull(own.id) });
}

// DELETE /api/organizer/events/:id
async function deleteEvent(req, res) {
  const own = await findOwnEvent(req);

  // Rule 7: an event with orders or sold tickets is never deleted
  const orders = await prisma.order.count({ where: { eventId: own.id } });
  const sold = await prisma.ticketType.aggregate({ where: { eventId: own.id }, _sum: { sold: true } });
  if (orders > 0 || (sold._sum.sold || 0) > 0) {
    throw new AppError("This event has sales history and cannot be deleted. Cancel it instead.", 409);
  }

  await prisma.event.delete({ where: { id: own.id } });
  res.json({ message: "Event deleted." });
}

// POST /api/organizer/events/:id/ticket-types
async function createTicketType(req, res) {
  const own = await findOwnEvent(req);
  assertNotCancelled(own);

  const { errors, values } = validateTicketType(req.body || {}, own);
  if (errors.length > 0) throw new AppError(errors.join(" "), 400);

  const count = await prisma.ticketType.count({ where: { eventId: own.id } });
  if (count >= 10) throw new AppError("An event can have at most 10 ticket types.", 409);

  await prisma.ticketType.create({ data: { ...values, eventId: own.id } });
  res.status(201).json({ event: await loadFull(own.id) });
}

// Loads a ticket type that belongs to the organizer's event
async function findOwnTicketType(req, own) {
  const typeId = requireId(req.params.typeId, "Ticket type id");
  const ticketType = await prisma.ticketType.findFirst({ where: { id: typeId, eventId: own.id } });
  if (!ticketType) throw new AppError("Ticket type not found.", 404);
  return ticketType;
}

// PUT /api/organizer/events/:id/ticket-types/:typeId
async function updateTicketType(req, res) {
  const own = await findOwnEvent(req);
  assertNotCancelled(own);
  const current = await findOwnTicketType(req, own);

  const { errors, values } = validateTicketType(req.body || {}, own);
  if (errors.length > 0) throw new AppError(errors.join(" "), 400);

  // Buyers already paid the old price, and capacity can never drop below what is sold
  if (values.capacity < current.sold) {
    throw new AppError("Capacity cannot be lower than the " + current.sold + " tickets already sold.", 409);
  }
  if (current.sold > 0 && values.priceCents !== current.priceCents) {
    throw new AppError("The price cannot change after tickets were sold.", 409);
  }

  await prisma.ticketType.update({ where: { id: current.id }, data: values });
  res.json({ event: await loadFull(own.id) });
}

// DELETE /api/organizer/events/:id/ticket-types/:typeId
async function deleteTicketType(req, res) {
  const own = await findOwnEvent(req);
  assertNotCancelled(own);
  const current = await findOwnTicketType(req, own);

  if (current.sold > 0) {
    throw new AppError("Tickets of this type were sold, so it cannot be deleted.", 409);
  }

  // A published event must keep at least one ticket type
  if (own.status === "PUBLISHED") {
    const count = await prisma.ticketType.count({ where: { eventId: own.id } });
    if (count <= 1) throw new AppError("A published event needs at least one ticket type.", 409);
  }

  await prisma.ticketType.delete({ where: { id: current.id } });
  res.json({ event: await loadFull(own.id) });
}

module.exports = {
  listMyEvents,
  getMyEvent,
  createEvent,
  updateEvent,
  changeStatus,
  deleteEvent,
  createTicketType,
  updateTicketType,
  deleteTicketType,
};