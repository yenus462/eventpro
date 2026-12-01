// Checks tickets and QR codes. The server must be running (npm start).
// It creates its own test users, events and orders, and deletes them at the end.
// Usage:  npm run check:tickets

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
  const emails = ["tk-org-" + stamp + "@example.com", "tk-a1-" + stamp + "@example.com", "tk-a2-" + stamp + "@example.com"];

  try {
    const hash = await bcrypt.hash(password, 10);
    const make = (email, name, role) =>
      prisma.user.create({ data: { name, email, passwordHash: hash, phone: "0911000003", role } });
    const org = await make(emails[0], "Ticket Organizer", "ORGANIZER");
    const a1 = await make(emails[1], "Ticket Attendee One", "ATTENDEE");
    await make(emails[2], "Ticket Attendee Two", "ATTENDEE");

    const login = async (email) => (await call("POST", "/auth/login", { email, password })).data.token;
    const tokenOrg = await login(emails[0]);
    const t1 = await login(emails[1]);
    const t2 = await login(emails[2]);

    const category = await prisma.category.findFirst();
    const baseEvent = {
      description: "Automatic test event for tickets.",
      venue: "Test Hall",
      city: "Testville",
      organizerId: org.id,
      categoryId: category.id,
    };
    const sale = { saleStart: when(-10, 0), saleEnd: when(30, 20) };

    const upcoming = await prisma.event.create({
      data: {
        ...baseEvent,
        title: "Tickets Upcoming " + stamp,
        status: "PUBLISHED",
        startsAt: when(30, 15),
        endsAt: when(30, 20),
        ticketTypes: { create: [{ name: "Standard", priceCents: 1200, capacity: 50, ...sale }] },
      },
      include: { ticketTypes: true },
    });
    const pastEvent = await prisma.event.create({
      data: {
        ...baseEvent,
        title: "Tickets Past " + stamp,
        status: "PUBLISHED",
        startsAt: when(-5, 10),
        endsAt: when(-5, 12),
        ticketTypes: { create: [{ name: "Old", priceCents: 500, capacity: 10, saleStart: when(-10, 0), saleEnd: when(-5, 12) }] },
      },
      include: { ticketTypes: true },
    });

    // Real purchase through the API
    const bought = await call("POST", "/orders", { eventId: upcoming.id, items: [{ ticketTypeId: upcoming.ticketTypes[0].id, quantity: 2 }] }, t1);
    check("setup: purchase of 2 tickets works", bought.status === 201, "got " + bought.status);
    const codes = bought.data.order.tickets.map((t) => t.code);

    // A ticket for an event that already ended, inserted directly
    const pastOrder = await prisma.order.create({
      data: {
        userId: a1.id,
        eventId: pastEvent.id,
        status: "PAID",
        totalCents: 500,
        items: { create: [{ ticketTypeId: pastEvent.ticketTypes[0].id, quantity: 1, unitPriceCents: 500 }] },
      },
    });
    const pastCode = "EP-" + "A1B2C3D4E5F60718";
    await prisma.ticket.create({ data: { code: pastCode, orderId: pastOrder.id, ticketTypeId: pastEvent.ticketTypes[0].id } });

    // ---------- Access control ----------
    check("tickets without a token returns 401", (await call("GET", "/tickets/me")).status === 401);
    check("an organizer cannot use ticket routes (403)", (await call("GET", "/tickets/me", null, tokenOrg)).status === 403);

    // ---------- Listing ----------
    const mine = await call("GET", "/tickets/me", null, t1);
    check("my tickets returns 200", mine.status === 200, "got " + mine.status);
    const list = (mine.data && mine.data.tickets) || [];
    check("I see my 3 tickets (2 upcoming, 1 past)", list.length === 3, "got " + list.length);
    check("tickets are sorted by event date (past first)", list[0] && list[0].code === pastCode);
    check("each ticket has event details and a type", list.every((t) => t.event.title && t.ticketType.name));
    check("a new ticket is VALID", list.filter((t) => t.state === "VALID").length === 2);
    check("a ticket of a finished event is EXPIRED", list.find((t) => t.code === pastCode).state === "EXPIRED");
    check("tickets contain no email or password data", !JSON.stringify(mine.data).toLowerCase().includes("password") && !JSON.stringify(mine.data).includes("@example.com"));

    const up = await call("GET", "/tickets/me?scope=upcoming", null, t1);
    check("scope=upcoming shows only upcoming tickets", up.data && up.data.tickets.length === 2 && up.data.tickets.every((t) => t.state === "VALID"));
    const pa = await call("GET", "/tickets/me?scope=past", null, t1);
    check("scope=past shows only past tickets", pa.data && pa.data.tickets.length === 1 && pa.data.tickets[0].code === pastCode);
    check("bad scope returns 400", (await call("GET", "/tickets/me?scope=banana", null, t1)).status === 400);

    const other = await call("GET", "/tickets/me", null, t2);
    check("another attendee sees none of my tickets", other.status === 200 && other.data.tickets.length === 0);

    // ---------- One ticket ----------
    const one = await call("GET", "/tickets/" + codes[0], null, t1);
    check("my ticket by code returns 200", one.status === 200 && one.data.ticket.code === codes[0], "got " + one.status);
    const lower = await call("GET", "/tickets/" + codes[0].toLowerCase(), null, t1);
    check("the code works in lowercase too", lower.status === 200);
    check("another attendee's ticket returns 404", (await call("GET", "/tickets/" + codes[0], null, t2)).status === 404);
    check("an unknown but well-formed code returns 404", (await call("GET", "/tickets/EP-0000000000000000", null, t1)).status === 404);
    check("a malformed code returns 400", (await call("GET", "/tickets/not-a-code", null, t1)).status === 400);
    check("a code with extra characters returns 400", (await call("GET", "/tickets/" + codes[0] + "XX", null, t1)).status === 400);

    // ---------- QR code ----------
    const qr = await call("GET", "/tickets/" + codes[0] + "/qr", null, t1);
    check("QR endpoint returns 200", qr.status === 200, "got " + qr.status);
    const url = (qr.data && qr.data.qrDataUrl) || "";
    check("QR is a PNG data URL", url.startsWith("data:image/png;base64,"));
    const bytes = Buffer.from(url.replace("data:image/png;base64,", ""), "base64");
    check("the QR data is a real PNG image", bytes.length > 200 && bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])));
    const qr2 = await call("GET", "/tickets/" + codes[1] + "/qr", null, t1);
    check("different tickets give different QR images", qr2.data && qr2.data.qrDataUrl !== url);
    check("QR of another attendee's ticket returns 404", (await call("GET", "/tickets/" + codes[0] + "/qr", null, t2)).status === 404);
    check("QR without a token returns 401", (await call("GET", "/tickets/" + codes[0] + "/qr")).status === 401);

    // ---------- States ----------
    await prisma.ticket.update({ where: { code: codes[0] }, data: { checkedInAt: new Date() } });
    const used = await call("GET", "/tickets/" + codes[0], null, t1);
    check("a checked-in ticket is USED", used.data && used.data.ticket.state === "USED");
    check("a USED ticket still has a QR (shows it was used)", (await call("GET", "/tickets/" + codes[0] + "/qr", null, t1)).status === 200);

    await prisma.order.update({ where: { id: bought.data.order.id }, data: { status: "CANCELLED", cancelledAt: new Date() } });
    const cancelled = await call("GET", "/tickets/" + codes[1], null, t1);
    check("a ticket of a cancelled order is CANCELLED", cancelled.data && cancelled.data.ticket.state === "CANCELLED");
    check("a cancelled ticket has no QR (409)", (await call("GET", "/tickets/" + codes[1] + "/qr", null, t1)).status === 409);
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