// Checks the check-in system. The server must be running (npm start).
// It creates its own test users, events and orders, and deletes them at the end.
// Usage:  npm run check:checkin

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

function hoursFromNow(hours) {
  return new Date(Date.now() + hours * 60 * 60 * 1000);
}

async function main() {
  const stamp = Date.now();
  const password = "Test1234pass";
  const emails = ["ci-org1-" + stamp + "@example.com", "ci-org2-" + stamp + "@example.com", "ci-att-" + stamp + "@example.com"];

  try {
    const hash = await bcrypt.hash(password, 10);
    const make = (email, name, role) =>
      prisma.user.create({ data: { name, email, passwordHash: hash, phone: "0911000003", role } });
    const org1 = await make(emails[0], "Checkin Organizer One", "ORGANIZER");
    await make(emails[1], "Checkin Organizer Two", "ORGANIZER");
    const att = await make(emails[2], "Checkin Attendee", "ATTENDEE");

    const login = async (email) => (await call("POST", "/auth/login", { email, password })).data.token;
    const o1 = await login(emails[0]);
    const o2 = await login(emails[1]);
    const ta = await login(emails[2]);

    const category = await prisma.category.findFirst();
    const base = {
      description: "Automatic test event for check-in.",
      venue: "Test Hall",
      city: "Testville",
      organizerId: org1.id,
      categoryId: category.id,
    };
    const mkEvent = (title, status, startsAt, endsAt) =>
      prisma.event.create({
        data: {
          ...base,
          title: title + " " + stamp,
          status,
          startsAt,
          endsAt,
          ticketTypes: { create: [{ name: "Door", priceCents: 500, capacity: 50, saleStart: hoursFromNow(-240), saleEnd: endsAt }] },
        },
        include: { ticketTypes: true },
      });

    const soon = await mkEvent("Checkin Soon", "PUBLISHED", hoursFromNow(2), hoursFromNow(6));
    const far = await mkEvent("Checkin Far", "PUBLISHED", hoursFromNow(24 * 30), hoursFromNow(24 * 30 + 5));
    const ended = await mkEvent("Checkin Ended", "PUBLISHED", hoursFromNow(-72), hoursFromNow(-68));
    const cancelledEvent = await mkEvent("Checkin Cancelled", "CANCELLED", hoursFromNow(2), hoursFromNow(6));

    const buy = (eventId, ticketTypeId, quantity) =>
      call("POST", "/orders", { eventId, items: [{ ticketTypeId, quantity }] }, ta);

    // Real purchases: 7 tickets for the event starting soon, 1 for the far event
    const big = await buy(soon.id, soon.ticketTypes[0].id, 7);
    check("setup: 7 tickets bought for the event starting soon", big.status === 201, "got " + big.status);
    const codes = big.data.order.tickets.map((t) => t.code);
    const farBuy = await buy(far.id, far.ticketTypes[0].id, 1);
    check("setup: 1 ticket bought for the far event", farBuy.status === 201, "got " + farBuy.status);
    const farCode = farBuy.data.order.tickets[0].code;

    // A cancelled order on the soon event (cancelled directly, the 24h rule would block the API)
    const extra = await buy(soon.id, soon.ticketTypes[0].id, 1);
    const cancelledCode = extra.data.order.tickets[0].code;
    await prisma.order.update({ where: { id: extra.data.order.id }, data: { status: "CANCELLED", cancelledAt: new Date() } });

    // Tickets inserted directly for the ended and cancelled events
    const insertTicket = async (event, code) => {
      const type = event.ticketTypes[0];
      const order = await prisma.order.create({
        data: {
          userId: att.id,
          eventId: event.id,
          status: "PAID",
          totalCents: 500,
          items: { create: [{ ticketTypeId: type.id, quantity: 1, unitPriceCents: 500 }] },
        },
      });
      await prisma.ticket.create({ data: { code, orderId: order.id, ticketTypeId: type.id } });
    };
    await insertTicket(ended, "EP-1111111111111111");
    await insertTicket(cancelledEvent, "EP-2222222222222222");

    const scan = (eventId, code, token) => call("POST", "/organizer/events/" + eventId + "/check-in", { code }, token);

    // ---------- Access control ----------
    check("check-in without a token returns 401", (await scan(soon.id, codes[0])).status === 401);
    check("an attendee cannot check people in (403)", (await scan(soon.id, codes[0], ta)).status === 403);
    check("another organizer gets 404 for my event", (await scan(soon.id, codes[0], o2)).status === 404);
    check("a bad event id returns 400", (await scan("abc", codes[0], o1)).status === 400);

    // ---------- Input validation ----------
    check("missing code returns 400", (await call("POST", "/organizer/events/" + soon.id + "/check-in", {}, o1)).status === 400);
    check("malformed code returns 400", (await scan(soon.id, "not-a-code", o1)).status === 400);
    check("object as code returns 400", (await call("POST", "/organizer/events/" + soon.id + "/check-in", { code: { x: 1 } }, o1)).status === 400);
    check("an unknown but well-formed code returns 404", (await scan(soon.id, "EP-0000000000000000", o1)).status === 404);
    check("a ticket of another event is not found here (404)", (await scan(soon.id, farCode, o1)).status === 404);

    // ---------- Event rules ----------
    check("check-in before the window opens returns 409", (await scan(far.id, farCode, o1)).status === 409);
    check("check-in after the event ended returns 409", (await scan(ended.id, "EP-1111111111111111", o1)).status === 409);
    check("check-in for a cancelled event returns 409", (await scan(cancelledEvent.id, "EP-2222222222222222", o1)).status === 409);
    check("a cancelled order's ticket is refused (409)", (await scan(soon.id, cancelledCode, o1)).status === 409);

    // ---------- Successful check-in ----------
    const first = await scan(soon.id, codes[0], o1);
    check("a valid ticket is checked in (200)", first.status === 200, "got " + first.status);
    check(
      "the response shows the attendee and ticket type",
      first.data && first.data.result === "CHECKED_IN" && first.data.ticket.attendee === "Checkin Attendee" && first.data.ticket.ticketType === "Door"
    );
    const dbTicket = await prisma.ticket.findUnique({ where: { code: codes[0] } });
    check("the ticket is marked used in the database", dbTicket.checkedInAt !== null);

    const again = await scan(soon.id, codes[0], o1);
    check("scanning the same ticket again returns 409", again.status === 409, "got " + again.status);
    check("the message says it was already used", again.data && again.data.error.message.includes("already used"));

    const lower = await scan(soon.id, codes[1].toLowerCase(), o1);
    check("a lowercase code works too", lower.status === 200, "got " + lower.status);

    // ---------- THE RACE (rule 4): six phones scan the same ticket ----------
    const race = await Promise.all(Array.from({ length: 6 }, () => scan(soon.id, codes[2], o1)));
    check("6 simultaneous scans of one ticket: exactly 1 succeeds", race.filter((r) => r.status === 200).length === 1, race.map((r) => r.status).join(","));
    check("the other 5 are refused with 409", race.filter((r) => r.status === 409).length === 5);

    const different = await Promise.all([codes[3], codes[4], codes[5]].map((c) => scan(soon.id, c, o1)));
    check("3 different tickets scanned at the same time all succeed", different.every((r) => r.status === 200), different.map((r) => r.status).join(","));

    // ---------- Stats ----------
    const stats = await call("GET", "/organizer/events/" + soon.id + "/check-in/stats", null, o1);
    check("stats returns 200", stats.status === 200, "got " + stats.status);
    const s = (stats.data && stats.data.stats) || {};
    check("stats: 7 tickets, 6 checked in, 1 remaining", s.totalTickets === 7 && s.checkedIn === 6 && s.remaining === 1);
    check("stats: attendance rate 0.857 and 1 cancelled ticket", s.attendanceRate === 0.857 && s.cancelledTickets === 1);
    check("stats: check-in is OPEN for the soon event", s.checkInStatus === "OPEN");
    const farStats = await call("GET", "/organizer/events/" + far.id + "/check-in/stats", null, o1);
    check("stats: check-in is NOT_OPEN for the far event", farStats.data && farStats.data.stats.checkInStatus === "NOT_OPEN");
    check("stats of another organizer's event returns 404", (await call("GET", "/organizer/events/" + soon.id + "/check-in/stats", null, o2)).status === 404);
    check("stats as an attendee returns 403", (await call("GET", "/organizer/events/" + soon.id + "/check-in/stats", null, ta)).status === 403);

    // ---------- Attendee list ----------
    const list = await call("GET", "/organizer/events/" + soon.id + "/attendees", null, o1);
    check("attendee list returns 200 with 8 tickets", list.status === 200 && list.data.pagination.total === 8, "got " + list.status);
    check("the list shows name, email and state", list.data && list.data.attendees.every((a) => a.attendee.name && a.attendee.email && a.state));
    check("the list never contains password data", !JSON.stringify(list.data).toLowerCase().includes("passwordhash"));
    check("state=used shows 6", (await call("GET", "/organizer/events/" + soon.id + "/attendees?state=used", null, o1)).data.pagination.total === 6);
    check("state=valid shows 1", (await call("GET", "/organizer/events/" + soon.id + "/attendees?state=valid", null, o1)).data.pagination.total === 1);
    check("state=cancelled shows 1", (await call("GET", "/organizer/events/" + soon.id + "/attendees?state=cancelled", null, o1)).data.pagination.total === 1);
    check("search by attendee name shows 8", (await call("GET", "/organizer/events/" + soon.id + "/attendees?search=" + encodeURIComponent("Checkin Attendee"), null, o1)).data.pagination.total === 8);
    check("search by ticket code finds 1", (await call("GET", "/organizer/events/" + soon.id + "/attendees?search=" + codes[0].toLowerCase(), null, o1)).data.pagination.total === 1);
    const paged = await call("GET", "/organizer/events/" + soon.id + "/attendees?pageSize=3&page=2", null, o1);
    check("pagination works (3 per page, 3 pages)", paged.data && paged.data.attendees.length === 3 && paged.data.pagination.totalPages === 3);
    check("bad state returns 400", (await call("GET", "/organizer/events/" + soon.id + "/attendees?state=banana", null, o1)).status === 400);
    check("page=0 returns 400", (await call("GET", "/organizer/events/" + soon.id + "/attendees?page=0", null, o1)).status === 400);
    check("another organizer cannot list my attendees (404)", (await call("GET", "/organizer/events/" + soon.id + "/attendees", null, o2)).status === 404);
    check("an attendee cannot list attendees (403)", (await call("GET", "/organizer/events/" + soon.id + "/attendees", null, ta)).status === 403);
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