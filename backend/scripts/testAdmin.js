// Checks the admin tools. The server must be running (npm start).
// It creates its own test data and deletes it at the end.
// Usage:  npm run check:admin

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
  if (!process.env.ADMIN_PASSWORD) {
    console.log("ADMIN_PASSWORD is not set in .env, cannot run.");
    process.exit(1);
  }

  const stamp = Date.now();
  const password = "Test1234pass";
  const emails = ["adm-org-" + stamp + "@example.com", "adm-att-" + stamp + "@example.com"];
  let categoryId = null;

  try {
    const hash = await bcrypt.hash(password, 10);
    const make = (email, name, role) =>
      prisma.user.create({ data: { name, email, passwordHash: hash, phone: "0911000003", role } });
    const org = await make(emails[0], "Admin Test Organizer", "ORGANIZER");
    await make(emails[1], "Admin Test Attendee", "ATTENDEE");

    const login = async (email, pass) => (await call("POST", "/auth/login", { email, password: pass })).data.token;
    const adminToken = await login("admin@eventpro.com", process.env.ADMIN_PASSWORD);
    const orgToken = await login(emails[0], password);
    const attToken = await login(emails[1], password);

    if (!adminToken) {
      console.log("Could not log in as the admin. Check that the seed was run and ADMIN_PASSWORD is correct.");
      process.exitCode = 1;
      return;
    }

    // ---------- Access control ----------
    check("admin routes without a token return 401", (await call("GET", "/admin/categories")).status === 401);
    check("an attendee is blocked (403)", (await call("GET", "/admin/categories", null, attToken)).status === 403);
    check("an organizer is blocked (403)", (await call("GET", "/admin/events", null, orgToken)).status === 403);
    check("an attendee cannot see platform stats (403)", (await call("GET", "/admin/stats", null, attToken)).status === 403);

    // ---------- Categories ----------
    const list = await call("GET", "/admin/categories", null, adminToken);
    check("category list returns 200 with event counts", list.status === 200 && list.data.categories.length >= 5 && typeof list.data.categories[0].eventCount === "number");
    const existingName = list.data.categories[0].name;

    const name = "Test Category " + stamp;
    const created = await call("POST", "/admin/categories", { name }, adminToken);
    check("create category returns 201", created.status === 201, "got " + created.status);
    categoryId = created.data && created.data.category.id;
    check("duplicate name in other letter case returns 409", (await call("POST", "/admin/categories", { name: name.toUpperCase() }, adminToken)).status === 409);
    check("too short name returns 400", (await call("POST", "/admin/categories", { name: "a" }, adminToken)).status === 400);
    check("object as name returns 400", (await call("POST", "/admin/categories", { name: { x: 1 } }, adminToken)).status === 400);

    const renamed = await call("PUT", "/admin/categories/" + categoryId, { name: name + " Renamed" }, adminToken);
    check("rename category returns 200", renamed.status === 200 && renamed.data.category.name === name + " Renamed", "got " + renamed.status);
    check("renaming to an existing name returns 409", (await call("PUT", "/admin/categories/" + categoryId, { name: existingName }, adminToken)).status === 409);
    check("renaming an unknown category returns 404", (await call("PUT", "/admin/categories/99999999", { name: "Whatever" }, adminToken)).status === 404);
    check("a bad category id returns 400", (await call("PUT", "/admin/categories/abc", { name: "Whatever" }, adminToken)).status === 400);
    check("deleting an unknown category returns 404", (await call("DELETE", "/admin/categories/99999999", null, adminToken)).status === 404);

    // ---------- Events: test data ----------
    const sale = { saleStart: when(-5, 0), saleEnd: when(30, 20) };
    const mkEvent = (title, status) =>
      prisma.event.create({
        data: {
          title: title + " " + stamp,
          description: "Automatic test event for the admin tools.",
          venue: "Test Hall",
          city: "Testville",
          status,
          startsAt: when(30, 15),
          endsAt: when(30, 20),
          organizerId: org.id,
          categoryId,
          ticketTypes: { create: [{ name: "Std", priceCents: 1500, capacity: 20, ...sale }] },
        },
        include: { ticketTypes: true },
      });
    const event1 = await mkEvent("Admin Event One", "PUBLISHED");
    const event2 = await mkEvent("Admin Event Two", "PUBLISHED");

    check("a category with events cannot be deleted (409)", (await call("DELETE", "/admin/categories/" + categoryId, null, adminToken)).status === 409);

    // ---------- Event list ----------
    const events = await call("GET", "/admin/events?categoryId=" + categoryId, null, adminToken);
    check("admin event list returns 200 with 2 events", events.status === 200 && events.data.pagination.total === 2, "got " + events.status);
    check("the list shows organizer name and email, sales and revenue", events.data.events.every((e) => e.organizer.email && typeof e.ticketsSold === "number" && typeof e.revenueCents === "number"));
    check("the list never contains password data", !JSON.stringify(events.data).toLowerCase().includes("passwordhash"));
    check("filter by status works", (await call("GET", "/admin/events?categoryId=" + categoryId + "&status=PUBLISHED", null, adminToken)).data.pagination.total === 2);
    check("filter by organizer works", (await call("GET", "/admin/events?organizerId=" + org.id, null, adminToken)).data.pagination.total === 2);
    check("search by title works", (await call("GET", "/admin/events?search=" + encodeURIComponent("Admin Event One " + stamp), null, adminToken)).data.events.length === 1);
    check("search by organizer email works", (await call("GET", "/admin/events?search=" + encodeURIComponent(emails[0]), null, adminToken)).data.pagination.total === 2);
    const paged = await call("GET", "/admin/events?categoryId=" + categoryId + "&pageSize=1", null, adminToken);
    check("pagination works (1 per page, 2 pages)", paged.data.events.length === 1 && paged.data.pagination.totalPages === 2);
    check("bad status returns 400", (await call("GET", "/admin/events?status=banana", null, adminToken)).status === 400);
    check("bad categoryId returns 400", (await call("GET", "/admin/events?categoryId=abc", null, adminToken)).status === 400);
    check("page=0 returns 400", (await call("GET", "/admin/events?page=0", null, adminToken)).status === 400);

    // ---------- Moderation ----------
    const status = (id, action, token) => call("PATCH", "/admin/events/" + id + "/status", { action }, token || adminToken);
    check("a bad action returns 400", (await status(event1.id, "explode")).status === 400);
    check("an unknown event returns 404", (await status(99999999, "cancel")).status === 404);
    check("an attendee cannot moderate (403)", (await status(event1.id, "cancel", attToken)).status === 403);
    check("the event is public before moderation", (await fetch(BASE + "/events/" + event1.id)).status === 200);

    const unpublished = await status(event1.id, "unpublish");
    check("unpublish returns 200 and the event becomes DRAFT", unpublished.status === 200 && unpublished.data.event.status === "DRAFT", "got " + unpublished.status);
    check("an unpublished event is hidden from the public (404)", (await fetch(BASE + "/events/" + event1.id)).status === 404);
    check("unpublishing a draft returns 409", (await status(event1.id, "unpublish")).status === 409);

    const cancelled = await status(event1.id, "cancel");
    check("cancel returns 200 and the event becomes CANCELLED", cancelled.status === 200 && cancelled.data.event.status === "CANCELLED");
    check("cancelling twice returns 409", (await status(event1.id, "cancel")).status === 409);
    check("unpublishing a cancelled event returns 409", (await status(event1.id, "unpublish")).status === 409);

    // ---------- Platform statistics ----------
    const before = await call("GET", "/admin/stats", null, adminToken);
    check("platform stats returns 200", before.status === 200, "got " + before.status);
    const b = (before.data && before.data.stats) || {};
    check("user counts add up and include the admin", b.users && b.users.total === b.users.ATTENDEE + b.users.ORGANIZER + b.users.ADMIN && b.users.ADMIN >= 1);
    check("event counts add up", b.events && b.events.total === b.events.DRAFT + b.events.PUBLISHED + b.events.CANCELLED);
    check("stats have 30 daily rows by default", b.salesByDay && b.salesByDay.length === 30 && b.days === 30);
    check("stats contain no password data", !JSON.stringify(before.data).toLowerCase().includes("password"));

    const bought = await call("POST", "/orders", { eventId: event2.id, items: [{ ticketTypeId: event2.ticketTypes[0].id, quantity: 2 }] }, attToken);
    check("setup: 2 tickets bought (3000 cents)", bought.status === 201 && bought.data.order.totalCents === 3000, "got " + bought.status);

    const after = await call("GET", "/admin/stats", null, adminToken);
    const a = (after.data && after.data.stats) || {};
    check("tickets sold grew by 2", a.ticketsSold - b.ticketsSold === 2);
    check("revenue grew by 3000", a.revenueCents - b.revenueCents === 3000);
    check("paid orders grew by 1", a.orders.PAID - b.orders.PAID === 1);

    const cancelOrder = await call("POST", "/orders/" + bought.data.order.id + "/cancel", null, attToken);
    check("setup: the order is cancelled", cancelOrder.status === 200, "got " + cancelOrder.status);
    const last = await call("GET", "/admin/stats", null, adminToken);
    check("after the cancel, tickets sold and revenue are back", last.data.stats.ticketsSold === b.ticketsSold && last.data.stats.revenueCents === b.revenueCents);
    check("cancelled orders grew by 1 and refunds by 3000", last.data.stats.orders.CANCELLED - b.orders.CANCELLED === 1 && last.data.stats.refundedCents - b.refundedCents === 3000);

    check("days=5 returns 5 rows", (await call("GET", "/admin/stats?days=5", null, adminToken)).data.stats.salesByDay.length === 5);
    check("days=0 returns 400", (await call("GET", "/admin/stats?days=0", null, adminToken)).status === 400);

    // ---------- Clean up, then delete the empty category ----------
    await prisma.order.deleteMany({ where: { event: { organizerId: org.id } } });
    await prisma.event.deleteMany({ where: { organizerId: org.id } });
    const del = await call("DELETE", "/admin/categories/" + categoryId, null, adminToken);
    check("an empty category can be deleted (200)", del.status === 200, "got " + del.status);
    check("a deleted category returns 404 on rename", (await call("PUT", "/admin/categories/" + categoryId, { name: "Gone Now" }, adminToken)).status === 404);
    categoryId = null;
  } finally {
    const users = await prisma.user.findMany({ where: { email: { in: emails } }, select: { id: true } });
    const ids = users.map((u) => u.id);
    await prisma.order.deleteMany({ where: { userId: { in: ids } } });
    await prisma.event.deleteMany({ where: { organizerId: { in: ids } } });
    await prisma.user.deleteMany({ where: { id: { in: ids } } });
    if (categoryId) await prisma.category.deleteMany({ where: { id: categoryId } });
    await prisma.$disconnect();
  }

  console.log("\nResult: " + passed + " passed, " + failed + " failed");
  process.exit(failed === 0 && process.exitCode !== 1 ? 0 : 1);
}

main().catch((error) => {
  console.error("Could not run the checks. Is the server running? ", error.message);
  process.exit(1);
});