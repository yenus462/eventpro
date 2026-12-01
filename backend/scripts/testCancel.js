// Checks order cancellation. The server must be running (npm start).
// It creates its own test users, events and orders, and deletes them at the end.
// Usage:  npm run check:cancel

require("dotenv").config();
const bcrypt = require("bcrypt");
const prisma = require("../lib/prisma");

const BASE = "http://localhost:" + (process.env.PORT || 5000) + "/api";
let passed = 0;
let failed = 0;

function check(name, condition, extra) {
  if (condition) {
    passed++;
    console.log("PASS  " + name);
  } else {
    failed++;
    console.log("FAIL  " + name + (extra ? "  -> " + extra : ""));
  }
}

async function call(method, path, body, token) {
  const headers = { "Content-Type": "application/json" };
  if (token) headers.Authorization = "Bearer " + token;
  const res = await fetch(BASE + path, { method, headers, body: body ? JSON.stringify(body) : undefined });
  let data = null;
  try {
    data = await res.json();
  } catch (error) {
    data = null;
  }
  return { status: res.status, data };
}

function when(days, hour) {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + days);
  d.setUTCHours(hour, 0, 0, 0);
  return d;
}

async function main() {
  const stamp = Date.now();
  const password = "Test1234pass";
  const emails = ["cx-org-" + stamp + "@example.com", "cx-a1-" + stamp + "@example.com", "cx-a2-" + stamp + "@example.com"];

  try {
    const hash = await bcrypt.hash(password, 10);
    const make = (email, name, role) =>
      prisma.user.create({ data: { name, email, passwordHash: hash, phone: "0911000003", role } });
    const org = await make(emails[0], "Cancel Organizer", "ORGANIZER");
    const a1 = await make(emails[1], "Cancel Attendee One", "ATTENDEE");
    await make(emails[2], "Cancel Attendee Two", "ATTENDEE");

    const login = async (email) => (await call("POST", "/auth/login", { email, password })).data.token;
    const t1 = await login(emails[1]);
    const t2 = await login(emails[2]);
    const tokenOrg = await login(emails[0]);

    const category = await prisma.category.findFirst();
    const sale = { saleStart: when(-10, 0), saleEnd: when(30, 20) };
    const makeEvent = (title, status, startsAt, endsAt, types) =>
      prisma.event.create({
        data: {
          title: title + " " + stamp,
          description: "Automatic test event for cancellation.",
          venue: "Test Hall",
          city: "Testville",
          status,
          startsAt,
          endsAt,
          organizerId: org.id,
          categoryId: category.id,
          ticketTypes: { create: types },
        },
        include: { ticketTypes: true },
      });

    const far = await makeEvent("Cancel Far", "PUBLISHED", when(30, 15), when(30, 20), [
      { name: "Paid", priceCents: 2000, capacity: 10, ...sale },
      { name: "Free", priceCents: 0, capacity: 10, ...sale },
    ]);
    const soonStart = new Date(Date.now() + 5 * 60 * 60 * 1000);
    const soon = await makeEvent("Cancel Soon", "PUBLISHED", soonStart, new Date(soonStart.getTime() + 3 * 60 * 60 * 1000), [
      { name: "Soon", priceCents: 500, capacity: 10, saleStart: when(-10, 0), saleEnd: new Date(soonStart.getTime() + 3 * 60 * 60 * 1000) },
    ]);

    const paid = far.ticketTypes.find((t) => t.name === "Paid");
    const free = far.ticketTypes.find((t) => t.name === "Free");
    const soonType = soon.ticketTypes[0];
    const buy = (token, eventId, items) => call("POST", "/orders", { eventId, items }, token);
    const soldOf = async (id) => (await prisma.ticketType.findUnique({ where: { id } })).sold;

    // ---------- Setup ----------
    const o1 = await buy(t1, far.id, [{ ticketTypeId: paid.id, quantity: 3 }, { ticketTypeId: free.id, quantity: 1 }]);
    check("setup: order bought", o1.status === 201, "got " + o1.status);
    const order1 = o1.data.order;
    check("setup: stock is 3 and 1", (await soldOf(paid.id)) === 3 && (await soldOf(free.id)) === 1);

    // ---------- Access control ----------
    check("cancel without a token returns 401", (await call("POST", "/orders/" + order1.id + "/cancel")).status === 401);
    check("an organizer cannot cancel orders (403)", (await call("POST", "/orders/" + order1.id + "/cancel", null, tokenOrg)).status === 403);
    check("another attendee gets 404", (await call("POST", "/orders/" + order1.id + "/cancel", null, t2)).status === 404);
    check("a bad order id returns 400", (await call("POST", "/orders/abc/cancel", null, t1)).status === 400);
    check("an unknown order returns 404", (await call("POST", "/orders/99999999/cancel", null, t1)).status === 404);
    check("the failed attempts changed nothing", (await soldOf(paid.id)) === 3);

    // ---------- Successful cancel ----------
    const cancelled = await call("POST", "/orders/" + order1.id + "/cancel", null, t1);
    check("cancel returns 200", cancelled.status === 200, "got " + cancelled.status);
    check("order is CANCELLED with a cancel time", cancelled.data && cancelled.data.order.status === "CANCELLED" && cancelled.data.order.cancelledAt);
    check("simulated refund equals the order total", cancelled.data && cancelled.data.refundCents === 6000);
    check("stock was returned (0 and 0)", (await soldOf(paid.id)) === 0 && (await soldOf(free.id)) === 0);
    check("cancelling twice returns 409", (await call("POST", "/orders/" + order1.id + "/cancel", null, t1)).status === 409);
    check("stock is still 0 after the second attempt", (await soldOf(paid.id)) === 0);

    const ticketList = await call("GET", "/tickets/me", null, t1);
    check("tickets of the cancelled order show state CANCELLED", ticketList.data && ticketList.data.tickets.length === 4 && ticketList.data.tickets.every((t) => t.state === "CANCELLED"));

    // The freed tickets can be bought again
    const again = await buy(t2, far.id, [{ ticketTypeId: paid.id, quantity: 10 }]);
    check("freed stock can be bought by someone else", again.status === 201, "got " + again.status);
    check("stock is full again", (await soldOf(paid.id)) === 10);

    // ---------- Rule 5: 24-hour cut-off ----------
    const o2 = await buy(t1, soon.id, [{ ticketTypeId: soonType.id, quantity: 2 }]);
    check("setup: order for an event starting in 5 hours", o2.status === 201, "got " + o2.status);
    const tooLate = await call("POST", "/orders/" + o2.data.order.id + "/cancel", null, t1);
    check("cancelling within 24 hours of the start returns 409 (rule 5)", tooLate.status === 409, "got " + tooLate.status);
    check("the refused cancel kept the stock", (await soldOf(soonType.id)) === 2);

    // But if the organizer cancels the event, the buyer may always cancel
    await prisma.event.update({ where: { id: soon.id }, data: { status: "CANCELLED" } });
    const eventCancelled = await call("POST", "/orders/" + o2.data.order.id + "/cancel", null, t1);
    check("buyers can cancel when the organizer cancelled the event", eventCancelled.status === 200, "got " + eventCancelled.status);
    check("stock was returned for the cancelled event", (await soldOf(soonType.id)) === 0);

    // ---------- Used tickets ----------
    const o3 = await buy(t1, far.id, [{ ticketTypeId: free.id, quantity: 2 }]);
    check("setup: free order", o3.status === 201 && o3.data.order.totalCents === 0, "got " + o3.status);
    await prisma.ticket.update({ where: { code: o3.data.order.tickets[0].code }, data: { checkedInAt: new Date() } });
    const used = await call("POST", "/orders/" + o3.data.order.id + "/cancel", null, t1);
    check("an order with a checked-in ticket cannot be cancelled (409)", used.status === 409, "got " + used.status);

    // ---------- Free orders ----------
    const o4 = await buy(t2, far.id, [{ ticketTypeId: free.id, quantity: 1 }]);
    const freeCancel = await call("POST", "/orders/" + o4.data.order.id + "/cancel", null, t2);
    check("a free order can be cancelled with refund 0", freeCancel.status === 200 && freeCancel.data.refundCents === 0, "got " + freeCancel.status);

    // ---------- Double cancel race ----------
    const stockBefore = await soldOf(free.id);
    const o5 = await buy(t2, far.id, [{ ticketTypeId: free.id, quantity: 3 }]);
    check("setup: order for the race", o5.status === 201, "got " + o5.status);
    const results = await Promise.all(
      Array.from({ length: 6 }, () => call("POST", "/orders/" + o5.data.order.id + "/cancel", null, t2))
    );
    check("6 simultaneous cancels: exactly one succeeds", results.filter((r) => r.status === 200).length === 1, results.map((r) => r.status).join(","));
    check("stock was returned only once", (await soldOf(free.id)) === stockBefore);
    check("stock never goes below zero", (await soldOf(free.id)) >= 0);
  } finally {
    const users = await prisma.user.findMany({ where: { email: { in: emails } }, select: { id: true } });
    const ids = users.map((u) => u.id);
    await prisma.order.deleteMany({ where: { userId: { in: ids } } });
    await prisma.event.deleteMany({ where: { organizerId: { in: ids } } });
    await prisma.user.deleteMany({ where: { id: { in: ids } } });
    await prisma.$disconnect();
  }

  console.log("\nResult: " + passed + " passed, " + failed + " failed");
  process.exit(failed === 0 ? 0 : 1);
}

main().catch((error) => {
  console.error("Could not run the checks. Is the server running? ", error.message);
  process.exit(1);
});