// Checks ordering and capacity protection. The server must be running (npm start).
// It creates its own test users, events and orders, and deletes them at the end.
// Usage:  npm run check:orders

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
  const emails = ["ord-org-" + stamp + "@example.com", "ord-a1-" + stamp + "@example.com", "ord-a2-" + stamp + "@example.com"];

  try {
    const hash = await bcrypt.hash(password, 10);
    const make = (email, name, role) =>
      prisma.user.create({ data: { name, email, passwordHash: hash, phone: "0911000003", role } });
    const org = await make(emails[0], "Order Organizer", "ORGANIZER");
    const a1 = await make(emails[1], "Order Attendee One", "ATTENDEE");
    const a2 = await make(emails[2], "Order Attendee Two", "ATTENDEE");

    const login = async (email) => (await call("POST", "/auth/login", { email, password })).data.token;
    const tokenOrg = await login(emails[0]);
    const t1 = await login(emails[1]);
    const t2 = await login(emails[2]);

    const category = await prisma.category.findFirst();
    const openSale = { saleStart: when(-1, 0), saleEnd: when(30, 20) };
    const type = (name, priceCents, capacity, extra) => ({ name, priceCents, capacity, ...openSale, ...extra });

    const makeEvent = (title, status, startsAt, endsAt, types) =>
      prisma.event.create({
        data: {
          title: title + " " + stamp,
          description: "Automatic test event for orders.",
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
    const typeOf = (ev, name) => ev.ticketTypes.find((t) => t.name === name);

    const main = await makeEvent("Orders Main", "PUBLISHED", when(30, 15), when(30, 20), [
      type("Normal", 1500, 100),
      type("Free", 0, 100),
      type("Tiny", 1000, 2),
      type("Race1", 100, 5),
      type("Race2", 100, 5),
      type("Future", 500, 10, { saleStart: when(5, 0) }),
      type("Closed", 500, 10, { saleStart: when(-5, 0), saleEnd: when(-1, 0) }),
    ]);
    const other = await makeEvent("Orders Other", "PUBLISHED", when(30, 15), when(30, 20), [type("Other", 500, 10)]);
    const draft = await makeEvent("Orders Draft", "DRAFT", when(30, 15), when(30, 20), [type("Draft", 500, 10)]);
    const cancelled = await makeEvent("Orders Cancelled", "CANCELLED", when(30, 15), when(30, 20), [type("Cancelled", 500, 10)]);
    const ended = await makeEvent("Orders Ended", "PUBLISHED", when(-3, 10), when(-3, 12), [
      type("Ended", 500, 10, { saleStart: when(-5, 0), saleEnd: when(-3, 12) }),
    ]);

    const normal = typeOf(main, "Normal");
    const free = typeOf(main, "Free");
    const tiny = typeOf(main, "Tiny");
    const race1 = typeOf(main, "Race1");
    const race2 = typeOf(main, "Race2");
    const future = typeOf(main, "Future");
    const closed = typeOf(main, "Closed");

    const buy = (token, eventId, items, extra) => call("POST", "/orders", { eventId, items, ...extra }, token);
    const soldOf = async (id) => (await prisma.ticketType.findUnique({ where: { id } })).sold;
    const ticketsOf = (id) => prisma.ticket.count({ where: { ticketTypeId: id } });

    // ---------- Access control ----------
    check("buying without a token returns 401", (await buy(null, main.id, [{ ticketTypeId: normal.id, quantity: 1 }])).status === 401);
    check("an organizer cannot buy tickets (403)", (await buy(tokenOrg, main.id, [{ ticketTypeId: normal.id, quantity: 1 }])).status === 403);
    check("my orders without a token returns 401", (await call("GET", "/orders/me")).status === 401);

    // ---------- Input validation ----------
    const one = [{ ticketTypeId: normal.id, quantity: 1 }];
    check("empty items returns 400", (await buy(t1, main.id, [])).status === 400);
    check("quantity 0 returns 400", (await buy(t1, main.id, [{ ticketTypeId: normal.id, quantity: 0 }])).status === 400);
    check("quantity 11 returns 400", (await buy(t1, main.id, [{ ticketTypeId: normal.id, quantity: 11 }])).status === 400);
    check("decimal quantity returns 400", (await buy(t1, main.id, [{ ticketTypeId: normal.id, quantity: 1.5 }])).status === 400);
    check("quantity as text returns 400", (await buy(t1, main.id, [{ ticketTypeId: normal.id, quantity: "2" }])).status === 400);
    check("the same ticket type twice returns 400", (await buy(t1, main.id, [...one, ...one])).status === 400);
    check(
      "more than 10 tickets in total returns 400 (rule 2)",
      (await buy(t1, main.id, [{ ticketTypeId: normal.id, quantity: 6 }, { ticketTypeId: free.id, quantity: 5 }])).status === 400
    );
    check("bad eventId returns 400", (await buy(t1, "abc", one)).status === 400);
    check("true as eventId returns 400", (await buy(t1, true, one)).status === 400);

    // ---------- Event and sale rules (rule 3) ----------
    check("draft event returns 404", (await buy(t1, draft.id, [{ ticketTypeId: typeOf(draft, "Draft").id, quantity: 1 }])).status === 404);
    check("cancelled event returns 404", (await buy(t1, cancelled.id, [{ ticketTypeId: typeOf(cancelled, "Cancelled").id, quantity: 1 }])).status === 404);
    check("unknown event returns 404", (await buy(t1, 99999999, one)).status === 404);
    check("an event that already ended returns 409", (await buy(t1, ended.id, [{ ticketTypeId: typeOf(ended, "Ended").id, quantity: 1 }])).status === 409);
    check("a ticket type of another event returns 400", (await buy(t1, main.id, [{ ticketTypeId: typeOf(other, "Other").id, quantity: 1 }])).status === 400);
    check("a ticket type that is not on sale yet returns 409", (await buy(t1, main.id, [{ ticketTypeId: future.id, quantity: 1 }])).status === 409);
    check("a ticket type whose sale has ended returns 409", (await buy(t1, main.id, [{ ticketTypeId: closed.id, quantity: 1 }])).status === 409);

    // ---------- A normal purchase ----------
    const paid = await buy(t1, main.id, [{ ticketTypeId: normal.id, quantity: 2 }], { totalCents: 1, priceCents: 1 });
    check("buying 2 tickets returns 201", paid.status === 201, "got " + paid.status);
    const order = paid.data && paid.data.order;
    check("the server computes the total and ignores the browser's price", order && order.totalCents === 3000);
    check("the order is PAID with the right line", order && order.status === "PAID" && order.items[0].quantity === 2 && order.items[0].unitPriceCents === 1500);
    check("2 tickets were issued with the right code format", order && order.tickets.length === 2 && order.tickets.every((t) => /^EP-[0-9A-F]{16}$/.test(t.code) && t.checkedInAt === null));
    check("stock was reduced by 2", (await soldOf(normal.id)) === 2);
    check("the order response has no password or email data", !JSON.stringify(paid.data).toLowerCase().includes("password") && !JSON.stringify(paid.data).includes("@example.com"));

    const mixed = await buy(t1, main.id, [{ ticketTypeId: normal.id, quantity: 1 }, { ticketTypeId: free.id, quantity: 1 }]);
    check("an order with two lines (one free) returns 201 with the right total", mixed.status === 201 && mixed.data.order.totalCents === 1500 && mixed.data.order.tickets.length === 2);

    // ---------- Capacity ----------
    check("asking for more than the capacity returns 409", (await buy(t1, main.id, [{ ticketTypeId: tiny.id, quantity: 3 }])).status === 409);
    check("a refused order leaves the stock untouched", (await soldOf(tiny.id)) === 0);
    check("buying exactly the capacity works", (await buy(t1, main.id, [{ ticketTypeId: tiny.id, quantity: 2 }])).status === 201);
    check("a sold-out ticket type returns 409", (await buy(t1, main.id, [{ ticketTypeId: tiny.id, quantity: 1 }])).status === 409);

    // All or nothing: the Normal line is fine, the Tiny line is sold out
    const normalBefore = await soldOf(normal.id);
    const atomic = await buy(t1, main.id, [{ ticketTypeId: normal.id, quantity: 1 }, { ticketTypeId: tiny.id, quantity: 1 }]);
    check("an order with one failing line returns 409", atomic.status === 409, "got " + atomic.status);
    check("the good line was rolled back (all or nothing)", (await soldOf(normal.id)) === normalBefore);

    // ---------- THE RACE (rule 1): nobody can buy past the capacity ----------
    const race1Results = await Promise.all(
      Array.from({ length: 12 }, (_, i) => buy(i % 2 === 0 ? t1 : t2, main.id, [{ ticketTypeId: race1.id, quantity: 1 }]))
    );
    const race1Ok = race1Results.filter((r) => r.status === 201).length;
    const race1Refused = race1Results.filter((r) => r.status === 409).length;
    check("12 simultaneous buyers, capacity 5: exactly 5 succeed", race1Ok === 5, "got " + race1Ok);
    check("the other 7 are refused with 409", race1Refused === 7, "got " + race1Refused);
    check("stock equals the capacity, never above it", (await soldOf(race1.id)) === 5);
    check("exactly 5 tickets exist for that type", (await ticketsOf(race1.id)) === 5);

    // Bigger orders racing: capacity 5, four buyers want 3 each, so only one can win
    const race2Results = await Promise.all(
      Array.from({ length: 4 }, (_, i) => buy(i % 2 === 0 ? t1 : t2, main.id, [{ ticketTypeId: race2.id, quantity: 3 }]))
    );
    check("4 simultaneous orders of 3 for capacity 5: exactly 1 succeeds", race2Results.filter((r) => r.status === 201).length === 1);
    check("stock is 3 and 3 tickets exist", (await soldOf(race2.id)) === 3 && (await ticketsOf(race2.id)) === 3);

    // ---------- Reading orders ----------
    const mineA = await call("GET", "/orders/me", null, t1);
    check("my orders returns 200 with my orders", mineA.status === 200 && mineA.data.orders.some((o) => o.id === order.id));

    const a2Order = race1Results.find((r, i) => i % 2 === 1 && r.status === 201);
    check("attendee two has an order from the race", Boolean(a2Order));
    if (a2Order) {
      const otherId = a2Order.data.order.id;
      check("my order list never shows another attendee's order", !mineA.data.orders.some((o) => o.id === otherId));
      check("another attendee's order returns 404", (await call("GET", "/orders/" + otherId, null, t1)).status === 404);
      check("my own order by id returns 200", (await call("GET", "/orders/" + otherId, null, t2)).status === 200);
    }
    check("a bad order id returns 400", (await call("GET", "/orders/abc", null, t1)).status === 400);

    // ---------- Codes are unique ----------
    const codes = (await prisma.ticket.findMany({ where: { order: { userId: { in: [a1.id, a2.id] } } }, select: { code: true } })).map((t) => t.code);
    check("every ticket code is unique", codes.length > 0 && new Set(codes).size === codes.length, codes.length + " tickets");
  } finally {
    // Remove all test data. Orders go first, because they protect users and events.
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