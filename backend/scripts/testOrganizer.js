// Checks organizer event management. The server must be running (npm start).
// It creates its own test users and events, and deletes them at the end.
// Usage:  npm run check:organizer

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

function iso(days, hour) {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + days);
  d.setUTCHours(hour, 0, 0, 0);
  return d.toISOString();
}

async function main() {
  const stamp = Date.now();
  const password = "Test1234pass";
  const emails = ["org-a-" + stamp + "@example.com", "org-b-" + stamp + "@example.com", "att-" + stamp + "@example.com"];

  try {
    const hash = await bcrypt.hash(password, 10);
    const make = (email, name, role) =>
      prisma.user.create({ data: { name, email, passwordHash: hash, phone: "0911000003", role } });
    const orgA = await make(emails[0], "Organizer A", "ORGANIZER");
    await make(emails[1], "Organizer B", "ORGANIZER");
    await make(emails[2], "Attendee", "ATTENDEE");

    const login = async (email) => (await call("POST", "/auth/login", { email, password })).data.token;
    const tokenA = await login(emails[0]);
    const tokenB = await login(emails[1]);
    const tokenAtt = await login(emails[2]);
    const adminLogin = await call("POST", "/auth/login", { email: "admin@eventpro.com", password: process.env.ADMIN_PASSWORD });
    const tokenAdmin = adminLogin.data && adminLogin.data.token;

    const category = await prisma.category.findFirst();
    const good = {
      title: "Automatic Test Event " + stamp,
      description: "A test event created by the check script.",
      venue: "Test Hall",
      city: "Testville",
      categoryId: category.id,
      startsAt: iso(30, 15),
      endsAt: iso(30, 20),
    };

    // Access control
    check("no token returns 401", (await call("GET", "/organizer/events")).status === 401);
    check("attendee is blocked (403)", (await call("GET", "/organizer/events", null, tokenAtt)).status === 403);
    if (tokenAdmin) {
      check("admin is blocked from organizer routes (403)", (await call("GET", "/organizer/events", null, tokenAdmin)).status === 403);
    }

    // Create and validation
    const created = await call("POST", "/organizer/events", good, tokenA);
    check("create event returns 201", created.status === 201, "got " + created.status);
    const eventId = created.data && created.data.event.id;
    check("new event is a DRAFT", created.data && created.data.event.status === "DRAFT");
    check("new event belongs to the organizer", created.data && created.data.event.organizer.id === orgA.id);

    check("short title returns 400", (await call("POST", "/organizer/events", { ...good, title: "ab" }, tokenA)).status === 400);
    check("end before start returns 400", (await call("POST", "/organizer/events", { ...good, endsAt: iso(30, 10) }, tokenA)).status === 400);
    check("bad date text returns 400", (await call("POST", "/organizer/events", { ...good, startsAt: "tomorrow" }, tokenA)).status === 400);
    check("unknown category returns 400", (await call("POST", "/organizer/events", { ...good, categoryId: 999999 }, tokenA)).status === 400);
    check("bad image URL returns 400", (await call("POST", "/organizer/events", { ...good, imageUrl: "javascript:alert(1)" }, tokenA)).status === 400);

    // Draft is hidden from the public
    check("draft is not public (404)", (await fetch(BASE + "/events/" + eventId)).status === 404);

    // Publishing needs a ticket type
    const noTypes = await call("PATCH", "/organizer/events/" + eventId + "/status", { action: "publish" }, tokenA);
    check("publishing without ticket types returns 409", noTypes.status === 409, "got " + noTypes.status);

    // Ticket types. The first one sells until the event ends (day 30, 20:00).
    const typeBody = { name: "General", priceCents: 1000, capacity: 10, saleStart: iso(-1, 0), saleEnd: iso(30, 20) };
    const t1 = await call("POST", "/organizer/events/" + eventId + "/ticket-types", typeBody, tokenA);
    check("create ticket type returns 201", t1.status === 201, "got " + t1.status);
    const typeId = t1.data && t1.data.event.ticketTypes[0].id;

    check("negative price returns 400", (await call("POST", "/organizer/events/" + eventId + "/ticket-types", { ...typeBody, priceCents: -5 }, tokenA)).status === 400);
    check("decimal price returns 400", (await call("POST", "/organizer/events/" + eventId + "/ticket-types", { ...typeBody, priceCents: 10.5 }, tokenA)).status === 400);
    check("zero capacity returns 400", (await call("POST", "/organizer/events/" + eventId + "/ticket-types", { ...typeBody, capacity: 0 }, tokenA)).status === 400);
    check("sales ending after the event returns 400", (await call("POST", "/organizer/events/" + eventId + "/ticket-types", { ...typeBody, saleEnd: iso(31, 0) }, tokenA)).status === 400);
    check("free ticket (price 0) is allowed", (await call("POST", "/organizer/events/" + eventId + "/ticket-types", { ...typeBody, name: "Free", priceCents: 0 }, tokenA)).status === 201);

    // Ownership (rule 6)
    check("other organizer cannot see my event (404)", (await call("GET", "/organizer/events/" + eventId, null, tokenB)).status === 404);
    check("other organizer cannot edit my event (404)", (await call("PUT", "/organizer/events/" + eventId, good, tokenB)).status === 404);
    check("other organizer cannot publish my event (404)", (await call("PATCH", "/organizer/events/" + eventId + "/status", { action: "publish" }, tokenB)).status === 404);
    check("other organizer cannot add ticket types (404)", (await call("POST", "/organizer/events/" + eventId + "/ticket-types", typeBody, tokenB)).status === 404);
    check("other organizer cannot delete my event (404)", (await call("DELETE", "/organizer/events/" + eventId, null, tokenB)).status === 404);
    const listB = await call("GET", "/organizer/events", null, tokenB);
    check("my list never shows another organizer's events", listB.data && !listB.data.events.some((e) => e.id === eventId));

    // Edit and publish
    const edited = await call("PUT", "/organizer/events/" + eventId, { ...good, title: "Edited Test Event " + stamp }, tokenA);
    check("edit event returns 200 with the new title", edited.status === 200 && edited.data.event.title === "Edited Test Event " + stamp, "got " + edited.status);

    // Shortening the event to end at 18:00 would leave tickets on sale until 20:00
    check("edit that makes ticket sales end after the event returns 409", (await call("PUT", "/organizer/events/" + eventId, { ...good, endsAt: iso(30, 18) }, tokenA)).status === 409);

    const published = await call("PATCH", "/organizer/events/" + eventId + "/status", { action: "publish" }, tokenA);
    check("publish returns 200", published.status === 200 && published.data.event.status === "PUBLISHED", "got " + published.status);
    check("published event is now public (200)", (await fetch(BASE + "/events/" + eventId)).status === 200);
    check("publishing twice returns 409", (await call("PATCH", "/organizer/events/" + eventId + "/status", { action: "publish" }, tokenA)).status === 409);
    check("bad action returns 400", (await call("PATCH", "/organizer/events/" + eventId + "/status", { action: "explode" }, tokenA)).status === 400);

    const unpublished = await call("PATCH", "/organizer/events/" + eventId + "/status", { action: "unpublish" }, tokenA);
    check("unpublish an event without sales returns 200 (DRAFT)", unpublished.status === 200 && unpublished.data.event.status === "DRAFT");
    await call("PATCH", "/organizer/events/" + eventId + "/status", { action: "publish" }, tokenA);

    // Sold tickets protect the event (we simulate a sale directly in the database)
    await prisma.ticketType.update({ where: { id: typeId }, data: { sold: 4 } });
    const lowCap = await call("PUT", "/organizer/events/" + eventId + "/ticket-types/" + typeId, { ...typeBody, capacity: 3 }, tokenA);
    check("capacity below sold returns 409", lowCap.status === 409, "got " + lowCap.status);
    const newPrice = await call("PUT", "/organizer/events/" + eventId + "/ticket-types/" + typeId, { ...typeBody, priceCents: 2000 }, tokenA);
    check("price change after sales returns 409", newPrice.status === 409, "got " + newPrice.status);
    const okEdit = await call("PUT", "/organizer/events/" + eventId + "/ticket-types/" + typeId, { ...typeBody, capacity: 20 }, tokenA);
    check("raising capacity after sales returns 200", okEdit.status === 200, "got " + okEdit.status);
    check("deleting a ticket type with sales returns 409", (await call("DELETE", "/organizer/events/" + eventId + "/ticket-types/" + typeId, null, tokenA)).status === 409);
    check("unpublishing an event with sales returns 409", (await call("PATCH", "/organizer/events/" + eventId + "/status", { action: "unpublish" }, tokenA)).status === 409);
    check("deleting an event with sales returns 409 (rule 7)", (await call("DELETE", "/organizer/events/" + eventId, null, tokenA)).status === 409);

    const mine = await call("GET", "/organizer/events/" + eventId, null, tokenA);
    check("organizer view shows tickets sold and revenue", mine.data && mine.data.event.ticketsSold === 4 && mine.data.event.revenueCents === 4000);

    // Cancel is final
    const cancel = await call("PATCH", "/organizer/events/" + eventId + "/status", { action: "cancel" }, tokenA);
    check("cancel event returns 200", cancel.status === 200 && cancel.data.event.status === "CANCELLED", "got " + cancel.status);
    check("cancelled event is hidden from the public (404)", (await fetch(BASE + "/events/" + eventId)).status === 404);
    check("cancelled event cannot be edited (409)", (await call("PUT", "/organizer/events/" + eventId, good, tokenA)).status === 409);
    check("cancelled event cannot be published again (409)", (await call("PATCH", "/organizer/events/" + eventId + "/status", { action: "publish" }, tokenA)).status === 409);
    check("cancelled event cannot get ticket types (409)", (await call("POST", "/organizer/events/" + eventId + "/ticket-types", typeBody, tokenA)).status === 409);

    // A fresh event with no sales can be deleted
    const fresh = await call("POST", "/organizer/events", good, tokenA);
    const freshId = fresh.data.event.id;
    const del = await call("DELETE", "/organizer/events/" + freshId, null, tokenA);
    check("event without sales can be deleted", del.status === 200, "got " + del.status);
    check("deleted event returns 404", (await call("GET", "/organizer/events/" + freshId, null, tokenA)).status === 404);

    // A published event must keep one ticket type
    const solo = await call("POST", "/organizer/events", good, tokenA);
    const soloId = solo.data.event.id;
    const soloType = await call("POST", "/organizer/events/" + soloId + "/ticket-types", typeBody, tokenA);
    await call("PATCH", "/organizer/events/" + soloId + "/status", { action: "publish" }, tokenA);
    const delLast = await call("DELETE", "/organizer/events/" + soloId + "/ticket-types/" + soloType.data.event.ticketTypes[0].id, null, tokenA);
    check("the last ticket type of a published event cannot be deleted (409)", delLast.status === 409, "got " + delLast.status);
  } finally {
    const users = await prisma.user.findMany({ where: { email: { in: emails } }, select: { id: true } });
    const ids = users.map((u) => u.id);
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