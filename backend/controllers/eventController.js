const prisma = require("../lib/prisma");
const AppError = require("../lib/AppError");
const { parseId } = require("../lib/validators");
const { eventSelect, shapeEvent } = require("../lib/eventFields");

const DEFAULT_PAGE_SIZE = 9;
const MAX_PAGE_SIZE = 50;
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

function readPositiveInt(value, fallback, label) {
  if (value === undefined) return fallback;
  const number = Number(value);
  if (!Number.isInteger(number) || number < 1) {
    throw new AppError(label + " must be a positive whole number.", 400);
  }
  return number;
}

// Reads "2026-12-01" as the start of that day (UTC). Returns null if invalid.
function readDate(value, label) {
  if (!DATE_REGEX.test(value)) {
    throw new AppError(label + " must look like 2026-12-01.", 400);
  }
  const date = new Date(value + "T00:00:00.000Z");
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) {
    throw new AppError(label + " is not a real date.", 400);
  }
  return date;
}

// GET /api/events
// Optional: ?search= &categoryId= &city= &from= &to= &minPrice= &maxPrice=
//           &sort=date|price|newest &past=true &page= &pageSize=
async function listEvents(req, res) {
  const q = req.query;
  const now = new Date();
  const and = [];

  // Public events only
  const where = { status: "PUBLISHED" };

  // Hide finished events unless asked
  if (q.past !== "true") {
    where.endsAt = { gte: now };
  }

  if (q.categoryId !== undefined) {
    const categoryId = parseId(q.categoryId);
    if (!categoryId) throw new AppError("categoryId must be a positive whole number.", 400);
    where.categoryId = categoryId;
  }

  if (q.search !== undefined) {
    const search = typeof q.search === "string" ? q.search.trim() : "";
    if (search.length > 100) throw new AppError("search is too long (maximum 100 characters).", 400);
    if (search !== "") {
      and.push({
        OR: [
          { title: { contains: search, mode: "insensitive" } },
          { venue: { contains: search, mode: "insensitive" } },
          { city: { contains: search, mode: "insensitive" } },
        ],
      });
    }
  }

  if (q.city !== undefined) {
    const city = typeof q.city === "string" ? q.city.trim() : "";
    if (city.length > 100) throw new AppError("city is too long.", 400);
    if (city !== "") where.city = { equals: city, mode: "insensitive" };
  }

  // Date range on the event start
  const startsAt = {};
  if (q.from !== undefined) startsAt.gte = readDate(q.from, "from");
  if (q.to !== undefined) {
    const to = readDate(q.to, "to");
    to.setUTCDate(to.getUTCDate() + 1); // include the whole "to" day
    startsAt.lt = to;
  }
  if (Object.keys(startsAt).length > 0) where.startsAt = startsAt;

  // Price filter: the event must have a ticket type inside the range
  const price = {};
  if (q.minPrice !== undefined) {
    const min = Number(q.minPrice);
    if (!Number.isInteger(min) || min < 0) throw new AppError("minPrice must be a whole number of cents, 0 or more.", 400);
    price.gte = min;
  }
  if (q.maxPrice !== undefined) {
    const max = Number(q.maxPrice);
    if (!Number.isInteger(max) || max < 0) throw new AppError("maxPrice must be a whole number of cents, 0 or more.", 400);
    price.lte = max;
  }
  if (Object.keys(price).length > 0) {
    and.push({ ticketTypes: { some: { priceCents: price } } });
  }

  if (and.length > 0) where.AND = and;

  const sort = q.sort === undefined ? "date" : q.sort;
  if (!["date", "newest"].includes(sort) && sort !== "price") {
    throw new AppError("sort must be date, price or newest.", 400);
  }

  const page = readPositiveInt(q.page, 1, "page");
  const pageSize = Math.min(readPositiveInt(q.pageSize, DEFAULT_PAGE_SIZE, "pageSize"), MAX_PAGE_SIZE);

  // Prisma cannot sort by "cheapest ticket" directly, so price sorting is done after loading
  // the page candidates. For date and newest the database sorts and paginates.
  const total = await prisma.event.count({ where });

  let rows;
  if (sort === "price") {
    const all = await prisma.event.findMany({ where, select: eventSelect });
    const shaped = all.map((e) => shapeEvent(e, now));
    shaped.sort((a, b) => (a.minPriceCents ?? Infinity) - (b.minPriceCents ?? Infinity) || a.id - b.id);
    const events = shaped.slice((page - 1) * pageSize, page * pageSize);
    return res.json({
      events,
      pagination: { page, pageSize, total, totalPages: Math.ceil(total / pageSize) },
    });
  }

  rows = await prisma.event.findMany({
    where,
    select: eventSelect,
    orderBy: sort === "newest" ? { createdAt: "desc" } : { startsAt: "asc" },
    skip: (page - 1) * pageSize,
    take: pageSize,
  });

  res.json({
    events: rows.map((e) => shapeEvent(e, now)),
    pagination: { page, pageSize, total, totalPages: Math.ceil(total / pageSize) },
  });
}

// GET /api/events/:id
async function getEvent(req, res) {
  const id = parseId(req.params.id);
  if (!id) throw new AppError("Event id must be a positive whole number.", 400);

  const event = await prisma.event.findFirst({
    where: { id, status: "PUBLISHED" },
    select: eventSelect,
  });
  if (!event) throw new AppError("Event not found.", 404);

  res.json({ event: shapeEvent(event) });
}

module.exports = { listEvents, getEvent };