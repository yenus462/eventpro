// Checks organizer analytics. The server must be running (npm start).
// It creates its own test users, events and orders, and deletes them at the end.
// Usage:  npm run check:analytics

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

const sum = (rows, key) => rows.reduce((total, row) => total + row[key], 0);

async function main() {
  const stamp = Date.now();
  const password = "Test1234pass";
  const emails = ["an-org1-" + stamp + "@example.com", "an-org2-" + stamp + "@example.com", "an-att-" + stamp + "@example.com"];

  try {
    const hash = await bcrypt.hash(password, 10);
    const make = (email, name, role) =>
      prisma.user.create({ data: { name, email, passwordHash: hash, phone: "0911000003", role } });
    const org1 = await make(emails[0], "Analytics Organizer One", "ORGANIZER");
    await make(emails[1], "Analytics Organizer Two", "ORGANIZER");
    await make(emails[2], "Analytics Attendee", "ATTENDEE");

    const login = async (email, pass) => (await call("POST", "/auth/login", { email, password: pass || password })).data.token;
    const o1 = await login(emails[0]);
    const o2 = await login(emails[1]);
    const ta = await login(emails[2]);
    const adminToken = process.env.ADMIN_PASSWORD ? await login("admin@eventpro.com", process.env.ADMIN_PASSWORD) : null;

    const category = await prisma.category.findFirst();
    const sale = { saleStart: when(-5, 0), saleEnd: when(30, 20) };
    const main = await prisma.event.create({
      data: {
        title: "Analytics Main " + stamp,
        description: "Automatic test event for analytics.",
        venue: "Test Hall",
        city: "Testville",
        status: "PUBLISHED",
        startsAt: when(30, 15),
        endsAt: when(30, 20),
        organizerId: org1.id,
        categoryId: category.id,
        ticketTypes: {
          create: [
            { name: "Normal", priceCents: 1000, capacity: 100, ...sale },
            { name: "VIP", priceCents: 3000, capacity: 10, ...sale },
          ],
        },
      },
      include: { ticketTypes: true },
    });
    await prisma.event.create({
      data: {
        title: "Analytics Draft " + stamp,
        description: "Automatic draft event for analytics.",
        venue: "Test Hall",
        city: "Testville",
        status: "DRAFT",
        startsAt: when(40, 15),
        endsAt: when(40, 20),
        organizerId: org1.id,
        categoryId: category.id,
      },
    });
    const normal = main.ticketTypes.find((t) => t.name === "Normal");
    const vip = main.ticketTypes.find((t) => t.name === "VIP");

    const buy = (ticketTypeId, quantity) => call("POST", "/orders", { eventId: main.id, items: [{ ticketTypeId, quantity }] }, ta);
    const b1 = await buy(normal.id, 3);
    const b2 = await buy(vip.id, 1);
    const b3 = await buy(normal.id, 2);
    check("setup: three orders bought", [b1, b2, b3].every((b) => b.status === 201), [b1.status, b2.status, b3.status].join(","));
    const cancel = await call("POST", "/orders/" + b3.data.order.id + "/cancel", null, ta);
    check("setup: one order cancelled (refund 2000)", cancel.status === 200 && cancel.data.refundCents === 2000, "got " + cancel.status);
    await prisma.ticket.update({ where: { code: b1.data.order.tickets[0].code }, data: { checkedInAt: new Date() } });

    // ---------- Access control ----------
    const url = "/organizer/events/" + main.id + "/analytics";
    check("analytics without a token returns 401", (await call("GET", url)).status === 401);
    check("an attendee cannot see analytics (403)", (await call("GET", url, null, ta)).status === 403);
    if (adminToken) check("an admin cannot use organizer analytics (403)", (await call("GET", url, null, adminToken)).status === 403);
    check("another organizer gets 404", (await call("GET", url, null, o2)).status === 404);
    check("a bad event id returns 400", (await call("GET", "/organizer/events/abc/analytics", null, o1)).status === 400);
    check("overall stats without a token returns 401", (await call("GET", "/organizer/stats")).status === 401);
    check("overall stats as an attendee returns 403", (await call("GET", "/organizer/stats", null, ta)).status === 403);

    // ---------- Event analytics ----------
    const a = await call("GET", url, null, o1);
    check("event analytics returns 200", a.status === 200, "got " + a.status);
    const s = (a.data && a.data.summary) || {};
    check("tickets sold 4 of capacity 110", s.ticketsSold === 4 && s.capacity === 110);
    check("revenue is 6000 (cancelled order excluded)", s.revenueCents === 6000);
    check("2 paid orders, average 3000", s.paidOrders === 2 && s.averageOrderCents === 3000);
    check("1 cancelled order, refunded 2000", s.cancelledOrders === 1 && s.refundedCents === 2000);
    check("1 checked in, attendance rate 0.25", s.checkedIn === 1 && s.attendanceRate === 0.25);
    check("sell-through rate is 0.036", s.sellThroughRate === 0.036);

    const types = (a.data && a.data.ticketTypes) || [];
    const tn = types.find((t) => t.name === "Normal");
    const tv = types.find((t) => t.name === "VIP");
    check("Normal: sold 3, remaining 97, revenue 3000", tn && tn.sold === 3 && tn.remaining === 97 && tn.revenueCents === 3000);
    check("VIP: sold 1, remaining 9, revenue 3000", tv && tv.sold === 1 && tv.remaining === 9 && tv.revenueCents === 3000);

    const rows = (a.data && a.data.salesByDay) || [];
    check("30 days of sales rows by default", rows.length === 30 && a.data.days === 30);
    check("daily rows add up to 2 orders, 4 tickets, 6000", sum(rows, "orders") === 2 && sum(rows, "tickets") === 4 && sum(rows, "revenueCents") === 6000);
    check("days are in order, oldest first", rows.every((r, i) => i === 0 || rows[i - 1].day < r.day));

    const seven = await call("GET", url + "?days=7", null, o1);
    check("days=7 returns 7 rows with the same totals", seven.data && seven.data.salesByDay.length === 7 && sum(seven.data.salesByDay, "revenueCents") === 6000);
    check("days=0 returns 400", (await call("GET", url + "?days=0", null, o1)).status === 400);
    check("days=91 returns 400", (await call("GET", url + "?days=91", null, o1)).status === 400);
    check("days=abc returns 400", (await call("GET", url + "?days=abc", null, o1)).status === 400);
    check("analytics contain no password data", !JSON.stringify(a.data).toLowerCase().includes("password"));

    // ---------- Overall stats ----------
    const o = await call("GET", "/organizer/stats", null, o1);
    check("overall stats returns 200", o.status === 200, "got " + o.status);
    const st = (o.data && o.data.stats) || {};
    check("2 events: 1 draft and 1 published", st.events && st.events.DRAFT === 1 && st.events.PUBLISHED === 1 && st.events.CANCELLED === 0 && st.events.total === 2);
    check("1 upcoming event", st.upcomingEvents === 1);
    check("totals: 4 sold, capacity 110, revenue 6000", st.ticketsSold === 4 && st.capacity === 110 && st.revenueCents === 6000);
    check("orders: 2 paid, 1 cancelled, refunded 2000", st.paidOrders === 2 && st.cancelledOrders === 1 && st.refundedCents === 2000);
    check("attendance: 1 checked in, rate 0.25", st.checkedIn === 1 && st.attendanceRate === 0.25);
    check("top events lists the main event with revenue 6000", st.topEvents && st.topEvents.length === 1 && st.topEvents[0].id === main.id && st.topEvents[0].revenueCents === 6000);
    check("overall sales rows add up to 6000", st.salesByDay && st.salesByDay.length === 30 && sum(st.salesByDay, "revenueCents") === 6000);

    const other = await call("GET", "/organizer/stats", null, o2);
    const os = (other.data && other.data.stats) || {};
    check("a new organizer sees only zeros", os.events && os.events.total === 0 && os.revenueCents === 0 && os.paidOrders === 0 && os.topEvents.length === 0);
    check("overall stats rejects days=0", (await call("GET", "/organizer/stats?days=0", null, o1)).status === 400);
    void org1;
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