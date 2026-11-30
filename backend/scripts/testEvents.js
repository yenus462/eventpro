// Checks the public category and event endpoints. The server must be running (npm start).
// It creates its own temporary events and deletes them at the end.
// Usage:  npm run check:events

require("dotenv").config();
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

async function get(path) {
  const res = await fetch(BASE + path);
  let data = null;
  try {
    data = await res.json();
  } catch (error) {
    data = null;
  }
  return { status: res.status, data };
}

function daysFromNow(days) {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + days);
  return d;
}

async function main() {
  const stamp = Date.now();
  const createdIds = [];

  try {
    const organizer = await prisma.user.findUnique({ where: { email: "organizer@example.com" } });
    const category = await prisma.category.findFirst({ orderBy: { id: "asc" } });
    const otherCategory = await prisma.category.findFirst({ orderBy: { id: "desc" } });

    const base = {
      description: "Automatic test event",
      venue: "Test Venue " + stamp,
      organizerId: organizer.id,
      categoryId: category.id,
    };

    const published = await prisma.event.create({
      data: {
        ...base,
        title: "Zz Published " + stamp,
        city: "Testville",
        startsAt: daysFromNow(40),
        endsAt: daysFromNow(40),
        status: "PUBLISHED",
        ticketTypes: {
          create: [
            { name: "Cheap", priceCents: 500, capacity: 10, sold: 10, saleStart: daysFromNow(-1), saleEnd: daysFromNow(40) },
            { name: "Dear", priceCents: 9000, capacity: 5, sold: 0, saleStart: daysFromNow(-1), saleEnd: daysFromNow(40) },
            { name: "Later", priceCents: 7000, capacity: 5, sold: 0, saleStart: daysFromNow(5), saleEnd: daysFromNow(40) },
          ],
        },
      },
    });
    const draft = await prisma.event.create({
      data: { ...base, title: "Zz Draft " + stamp, city: "Testville", startsAt: daysFromNow(41), endsAt: daysFromNow(41), status: "DRAFT" },
    });
    const cancelled = await prisma.event.create({
      data: { ...base, title: "Zz Cancelled " + stamp, city: "Testville", startsAt: daysFromNow(42), endsAt: daysFromNow(42), status: "CANCELLED" },
    });
    const past = await prisma.event.create({
      data: { ...base, title: "Zz Past " + stamp, city: "Testville", startsAt: daysFromNow(-10), endsAt: daysFromNow(-9), status: "PUBLISHED", categoryId: otherCategory.id },
    });
    createdIds.push(published.id, draft.id, cancelled.id, past.id);

    // Categories
    const cats = await get("/categories");
    check("categories returns 200 with a list", cats.status === 200 && cats.data.categories.length >= 5, "got " + cats.status);

    // Listing
    const list = await get("/events?search=" + encodeURIComponent("Zz ") + "&pageSize=50&city=Testville");
    const titles = ((list.data && list.data.events) || []).map((e) => e.id);
    check("list returns 200", list.status === 200, "got " + list.status);
    check("published upcoming event is listed", titles.includes(published.id));
    check("draft event is hidden", !titles.includes(draft.id));
    check("cancelled event is hidden", !titles.includes(cancelled.id));
    check("past event is hidden by default", !titles.includes(past.id));

    const withPast = await get("/events?past=true&search=" + encodeURIComponent("Zz Past " + stamp));
    check("past=true shows finished events", withPast.data && withPast.data.events.some((e) => e.id === past.id));

    const ev = list.data.events.find((e) => e.id === published.id);
    check("event has minPriceCents, remaining tickets and organizer name", ev && ev.minPriceCents === 500 && ev.ticketsRemaining === 10 && typeof ev.organizer.name === "string");
    check("event response has no organizer email or password data", !JSON.stringify(list.data).toLowerCase().includes("password") && !JSON.stringify(list.data).includes("@example.com"));

    // Filters
    const byCat = await get("/events?categoryId=" + otherCategory.id + "&past=true&search=" + encodeURIComponent("Zz Past " + stamp));
    check("category filter works", byCat.data && byCat.data.events.length === 1 && byCat.data.events[0].id === past.id);

    const bySearch = await get("/events?search=" + encodeURIComponent("zz published " + stamp));
    check("search is case-insensitive", bySearch.data && bySearch.data.events.length === 1);

    const byVenue = await get("/events?search=" + encodeURIComponent("Test Venue " + stamp));
    check("search matches venue", byVenue.data && byVenue.data.events.some((e) => e.id === published.id));

    const inRange = daysFromNow(40).toISOString().slice(0, 10);
    const byDate = await get("/events?from=" + inRange + "&to=" + inRange + "&city=Testville");
    check("date range filter works", byDate.data && byDate.data.events.some((e) => e.id === published.id) && byDate.data.events.every((e) => e.startsAt.slice(0, 10) === inRange));

    const byPrice = await get("/events?minPrice=8000&maxPrice=10000&city=Testville");
    check("price filter works", byPrice.data && byPrice.data.events.some((e) => e.id === published.id));
    const byPriceNone = await get("/events?minPrice=20000&city=Testville");
    check("price filter excludes events outside the range", byPriceNone.data && byPriceNone.data.events.length === 0);

    const byCity = await get("/events?city=testville");
    check("city filter is case-insensitive", byCity.data && byCity.data.events.some((e) => e.id === published.id));

    const sortedPrice = await get("/events?sort=price&city=Testville");
    check("sort=price returns 200", sortedPrice.status === 200, "got " + sortedPrice.status);

    // Pagination and validation
    const page1 = await get("/events?pageSize=1");
    check("pageSize=1 returns one event with pagination info", page1.data && page1.data.events.length === 1 && page1.data.pagination.pageSize === 1);
    const bigPage = await get("/events?pageSize=9999");
    check("pageSize is capped at 50", bigPage.data && bigPage.data.pagination.pageSize === 50);

    check("page=0 returns 400", (await get("/events?page=0")).status === 400);
    check("bad categoryId returns 400", (await get("/events?categoryId=abc")).status === 400);
    check("bad date returns 400", (await get("/events?from=2026-99-99")).status === 400);
    check("bad price returns 400", (await get("/events?minPrice=-5")).status === 400);
    check("bad sort returns 400", (await get("/events?sort=banana")).status === 400);

    // Details
    const detail = await get("/events/" + published.id);
    check("event details returns 200", detail.status === 200, "got " + detail.status);
    const types = (detail.data && detail.data.event.ticketTypes) || [];
    const cheap = types.find((t) => t.name === "Cheap");
    const dear = types.find((t) => t.name === "Dear");
    const later = types.find((t) => t.name === "Later");
    check("sold-out ticket type has remaining 0 and is not on sale", cheap && cheap.remaining === 0 && cheap.onSale === false);
    check("available ticket type is on sale", dear && dear.remaining === 5 && dear.onSale === true);
    check("ticket type with a future sale start is not on sale", later && later.onSale === false);

    check("draft event details returns 404", (await get("/events/" + draft.id)).status === 404);
    check("cancelled event details returns 404", (await get("/events/" + cancelled.id)).status === 404);
    check("unknown event returns 404", (await get("/events/99999999")).status === 404);
    check("bad event id returns 400", (await get("/events/abc")).status === 400);

    // Seeded sample events are visible
    const seeded = await get("/events?search=" + encodeURIComponent("Addis Tech Summit"));
    check("seeded sample event is listed", seeded.data && seeded.data.events.length >= 1);
  } finally {
    if (createdIds.length > 0) {
      await prisma.event.deleteMany({ where: { id: { in: createdIds } } });
    }
    await prisma.$disconnect();
  }

  console.log("\nResult: " + passed + " passed, " + failed + " failed");
  process.exit(failed === 0 ? 0 : 1);
}

main().catch((error) => {
  console.error("Could not run the checks. Is the server running? ", error.message);
  process.exit(1);
});