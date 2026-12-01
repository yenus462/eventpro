const prisma = require("./prisma");
const AppError = require("./AppError");
const { parseId } = require("./validators");

// Loads the event in req.params.id, but only if it belongs to the logged-in organizer.
// Someone else's event looks exactly like an event that does not exist (404).
// The select must include "id".
async function findOwnEventOrThrow(
  req,
  select = { id: true, title: true, status: true, startsAt: true, endsAt: true }
) {
  const id = parseId(req.params.id);
  if (!id) throw new AppError("Event id must be a positive whole number.", 400);

  const event = await prisma.event.findFirst({
    where: { id, organizerId: req.user.id },
    select,
  });
  if (!event) throw new AppError("Event not found.", 404);
  return event;
}

module.exports = { findOwnEventOrThrow };