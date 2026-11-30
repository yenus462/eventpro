const { cleanText } = require("./validators");

const URL_REGEX = /^https?:\/\/\S+$/i;
const MAX_PRICE_CENTS = 100000000; // 1,000,000.00
const MAX_CAPACITY = 100000;

// Reads an ISO date-time such as "2026-12-18T15:00:00Z". Returns a Date or null.
function readDateTime(value) {
  if (typeof value !== "string") return null;
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2})$/.test(value)) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

// Returns { errors, values } for creating or editing an event's details
function validateEvent(body) {
  const errors = [];

  const title = cleanText(body.title);
  const description = cleanText(body.description);
  const venue = cleanText(body.venue);
  const city = cleanText(body.city);
  const categoryId = Number(body.categoryId);
  const startsAt = readDateTime(body.startsAt);
  const endsAt = readDateTime(body.endsAt);

  let imageUrl = null;
  if (body.imageUrl !== undefined && body.imageUrl !== null && body.imageUrl !== "") {
    const url = cleanText(body.imageUrl);
    if (!URL_REGEX.test(url) || url.length > 500) {
      errors.push("Image URL must start with http:// or https:// (max 500 characters).");
    } else {
      imageUrl = url;
    }
  }

  if (title.length < 3 || title.length > 120) errors.push("Title must be between 3 and 120 characters.");
  if (description.length < 10 || description.length > 2000) errors.push("Description must be between 10 and 2000 characters.");
  if (venue.length < 2 || venue.length > 120) errors.push("Venue must be between 2 and 120 characters.");
  if (city.length < 2 || city.length > 80) errors.push("City must be between 2 and 80 characters.");
  if (!Number.isInteger(categoryId) || categoryId < 1) errors.push("A valid categoryId is required.");
  if (!startsAt) errors.push("startsAt must be a date-time like 2026-12-18T15:00:00Z.");
  if (!endsAt) errors.push("endsAt must be a date-time like 2026-12-18T20:00:00Z.");
  if (startsAt && endsAt && endsAt <= startsAt) errors.push("The event must end after it starts.");

  return {
    errors,
    values: { title, description, venue, city, categoryId, startsAt, endsAt, imageUrl },
  };
}

// Returns { errors, values } for a ticket type. The event decides the allowed sale window.
function validateTicketType(body, event) {
  const errors = [];

  const name = cleanText(body.name);
  const priceCents = body.priceCents;
  const capacity = body.capacity;
  const saleStart = readDateTime(body.saleStart);
  const saleEnd = readDateTime(body.saleEnd);

  if (name.length < 2 || name.length > 60) errors.push("Ticket name must be between 2 and 60 characters.");
  if (!Number.isInteger(priceCents) || priceCents < 0 || priceCents > MAX_PRICE_CENTS) {
    errors.push("priceCents must be a whole number of cents, 0 or more (0 means free).");
  }
  if (!Number.isInteger(capacity) || capacity < 1 || capacity > MAX_CAPACITY) {
    errors.push("capacity must be a whole number from 1 to " + MAX_CAPACITY + ".");
  }
  if (!saleStart) errors.push("saleStart must be a date-time like 2026-11-01T00:00:00Z.");
  if (!saleEnd) errors.push("saleEnd must be a date-time like 2026-12-18T15:00:00Z.");
  if (saleStart && saleEnd) {
    if (saleEnd <= saleStart) errors.push("saleEnd must be after saleStart.");
    if (saleEnd > event.endsAt) errors.push("Ticket sales cannot continue after the event ends.");
  }

  return { errors, values: { name, priceCents, capacity, saleStart, saleEnd } };
}

module.exports = { validateEvent, validateTicketType, readDateTime };