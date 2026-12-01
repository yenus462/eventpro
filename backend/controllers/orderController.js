const crypto = require("crypto");
const prisma = require("../lib/prisma");
const AppError = require("../lib/AppError");
const { parseId } = require("../lib/validators");
const { validateOrder } = require("../lib/orderValidators");
const { orderSelect } = require("../lib/orderFields");
const { isBeforeCancelCutoff, CANCEL_CUTOFF_HOURS } = require("../lib/orderRules");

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
          throw new AppError(
            "Sorry, those tickets were just taken or are no longer on sale. Please try again.",
            409
          );
        }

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

// POST /api/orders/:id/cancel
async function cancelOrder(req, res) {
  const id = parseId(req.params.id);
  if (!id) throw new AppError("Order id must be a positive whole number.", 400);

  const order = await prisma.order.findFirst({
    where: { id, userId: req.user.id },
    select: {
      id: true,
      status: true,
      totalCents: true,
      event: { select: { startsAt: true, status: true } },
      items: { select: { ticketTypeId: true, quantity: true } },
      tickets: { select: { checkedInAt: true } },
    },
  });
  if (!order) throw new AppError("Order not found.", 404);

  if (order.status !== "PAID") throw new AppError("This order is already cancelled.", 409);

  if (order.tickets.some((t) => t.checkedInAt)) {
    throw new AppError("Some tickets of this order were already used, so it cannot be cancelled.", 409);
  }

  // Rule 5: 24-hour cut-off. If the organizer cancelled the event, buyers may always cancel.
  const eventCancelled = order.event.status === "CANCELLED";
  if (!eventCancelled && !isBeforeCancelCutoff(order.event.startsAt)) {
    throw new AppError(
      "Orders can only be cancelled up to " + CANCEL_CUTOFF_HOURS + " hours before the event starts.",
      409
    );
  }

  await prisma.$transaction(async (tx) => {
    // Only the first cancel wins. If two clicks race, the second changes 0 rows.
    const changed = await tx.order.updateMany({
      where: { id: order.id, status: "PAID" },
      data: { status: "CANCELLED", cancelledAt: new Date() },
    });
    if (changed.count !== 1) {
      throw new AppError("This order was just cancelled.", 409);
    }

    // Give the tickets back to stock. "sold" can never go below zero.
    for (const item of order.items) {
      await tx.$executeRaw`
        UPDATE "TicketType"
        SET "sold" = GREATEST("sold" - ${item.quantity}::int, 0)
        WHERE "id" = ${item.ticketTypeId}
      `;
    }
  });

  const updated = await prisma.order.findUnique({ where: { id: order.id }, select: orderSelect });
  res.json({
    order: updated,
    refundCents: order.totalCents,
    message: "Order cancelled. The refund is simulated, so no real money moved.",
  });
}

module.exports = { createOrder, listMyOrders, getMyOrder, cancelOrder };