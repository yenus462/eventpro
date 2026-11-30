const crypto = require("crypto");
const prisma = require("../lib/prisma");
const AppError = require("../lib/AppError");
const { parseId } = require("../lib/validators");
const { validateOrder } = require("../lib/orderValidators");
const { orderSelect } = require("../lib/orderFields");

// A unique, hard-to-guess ticket code such as EP-3FA9C01B22D4E7A1
function newTicketCode() {
  return "EP-" + crypto.randomBytes(8).toString("hex").toUpperCase();
}

// POST /api/orders   body: { eventId, items: [{ ticketTypeId, quantity }] }
async function createOrder(req, res) {
  const { errors, values } = validateOrder(req.body || {});
  if (errors.length > 0) throw new AppError(errors.join(" "), 400);

  const now = new Date();

  // 1. Friendly checks, so the buyer gets a clear message
  const event = await prisma.event.findFirst({
    where: { id: values.eventId, status: "PUBLISHED" },
    select: {
      id: true,
      endsAt: true,
      ticketTypes: {
        select: { id: true, name: true, capacity: true, sold: true, saleStart: true, saleEnd: true },
      },
    },
  });
  if (!event) throw new AppError("Event not found.", 404);
  if (event.endsAt <= now) throw new AppError("This event has already ended.", 409);

  for (const item of values.items) {
    const type = event.ticketTypes.find((t) => t.id === item.ticketTypeId);
    if (!type) {
      throw new AppError("Ticket type " + item.ticketTypeId + " does not belong to this event.", 400);
    }
    if (now < type.saleStart || now > type.saleEnd) {
      throw new AppError('Tickets for "' + type.name + '" are not on sale right now.', 409);
    }
    if (type.capacity - type.sold < item.quantity) {
      throw new AppError('Not enough "' + type.name + '" tickets are left.', 409);
    }
  }

  // Lock ticket types in id order, so two orders can never wait on each other forever
  const ordered = [...values.items].sort((a, b) => a.ticketTypeId - b.ticketTypeId);

  // 2. Everything below is saved together, or not at all
  const orderId = await prisma.$transaction(
    async (tx) => {
      let totalCents = 0;
      const lines = [];

      for (const item of ordered) {
        // THE GUARD (rule 1). This one statement checks the stock and takes it.
        // If two buyers race for the last ticket, the database lets only one succeed.
        const changed = await tx.$executeRaw`
          UPDATE "TicketType"
          SET "sold" = "sold" + ${item.quantity}::int
          WHERE "id" = ${item.ticketTypeId}
            AND "eventId" = ${event.id}
            AND "sold" + ${item.quantity}::int <= "capacity"
            AND "saleStart" <= (NOW() AT TIME ZONE 'UTC')
            AND "saleEnd" >= (NOW() AT TIME ZONE 'UTC')
        `;
        if (changed !== 1) {
          // Throwing here undoes every earlier line of this order
          throw new AppError(
            "Sorry, those tickets were just taken or are no longer on sale. Please try again.",
            409
          );
        }

        // The row is locked by the update above, so this price cannot change under us
        const type = await tx.ticketType.findUnique({
          where: { id: item.ticketTypeId },
          select: { priceCents: true },
        });

        totalCents += type.priceCents * item.quantity;
        lines.push({
          ticketTypeId: item.ticketTypeId,
          quantity: item.quantity,
          unitPriceCents: type.priceCents,
        });
      }

      // Simulated payment: the order is marked PAID straight away
      const order = await tx.order.create({
        data: {
          userId: req.user.id,
          eventId: event.id,
          status: "PAID",
          totalCents,
          items: { create: lines },
        },
        select: { id: true },
      });

      // One ticket row per ticket bought
      const tickets = [];
      for (const line of lines) {
        for (let i = 0; i < line.quantity; i++) {
          tickets.push({ code: newTicketCode(), orderId: order.id, ticketTypeId: line.ticketTypeId });
        }
      }
      await tx.ticket.createMany({ data: tickets });

      return order.id;
    },
    { maxWait: 10000, timeout: 15000 }
  );

  const order = await prisma.order.findUnique({ where: { id: orderId }, select: orderSelect });
  res.status(201).json({ order });
}

// GET /api/orders/me
async function listMyOrders(req, res) {
  const orders = await prisma.order.findMany({
    where: { userId: req.user.id },
    orderBy: { createdAt: "desc" },
    select: orderSelect,
  });
  res.json({ orders });
}

// GET /api/orders/:id  (only my own orders; someone else's id looks like "not found")
async function getMyOrder(req, res) {
  const id = parseId(req.params.id);
  if (!id) throw new AppError("Order id must be a positive whole number.", 400);

  const order = await prisma.order.findFirst({
    where: { id, userId: req.user.id },
    select: orderSelect,
  });
  if (!order) throw new AppError("Order not found.", 404);

  res.json({ order });
}

module.exports = { createOrder, listMyOrders, getMyOrder };