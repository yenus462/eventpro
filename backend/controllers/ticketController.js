const prisma = require("../lib/prisma");
const AppError = require("../lib/AppError");
const { ticketSelect, shapeTicket } = require("../lib/ticketFields");
const { ticketQrDataUrl } = require("../lib/qr");

const CODE_REGEX = /^EP-[0-9A-F]{16}$/;

// Accepts a code in any letter case, and refuses anything that is not our format
function readCode(value) {
  const code = typeof value === "string" ? value.trim().toUpperCase() : "";
  if (!CODE_REGEX.test(code)) throw new AppError("Ticket code is not valid.", 400);
  return code;
}

// Loads a ticket only if it belongs to the logged-in attendee.
// Someone else's code looks exactly like an unknown code.
async function findOwnTicket(req) {
  const code = readCode(req.params.code);
  const ticket = await prisma.ticket.findFirst({
    where: { code, order: { userId: req.user.id } },
    select: ticketSelect,
  });
  if (!ticket) throw new AppError("Ticket not found.", 404);
  return ticket;
}

// GET /api/tickets/me   (optional: ?scope=upcoming | past)
async function listMyTickets(req, res) {
  const scope = req.query.scope;
  if (scope !== undefined && scope !== "upcoming" && scope !== "past") {
    throw new AppError("scope must be upcoming or past.", 400);
  }

  const now = new Date();
  const where = { order: { userId: req.user.id } };
  if (scope === "upcoming") where.order.event = { endsAt: { gt: now } };
  if (scope === "past") where.order.event = { endsAt: { lte: now } };

  const rows = await prisma.ticket.findMany({
    where,
    select: ticketSelect,
    orderBy: [{ order: { event: { startsAt: "asc" } } }, { id: "asc" }],
  });

  res.json({ tickets: rows.map((t) => shapeTicket(t, now)) });
}

// GET /api/tickets/:code
async function getMyTicket(req, res) {
  const ticket = await findOwnTicket(req);
  res.json({ ticket: shapeTicket(ticket) });
}

// GET /api/tickets/:code/qr
async function getTicketQr(req, res) {
  const ticket = await findOwnTicket(req);
  const shaped = shapeTicket(ticket);

  if (shaped.state === "CANCELLED") {
    throw new AppError("This ticket was cancelled and cannot be used.", 409);
  }

  res.json({ ticket: shaped, qrDataUrl: await ticketQrDataUrl(ticket.code) });
}

module.exports = { listMyTickets, getMyTicket, getTicketQr };