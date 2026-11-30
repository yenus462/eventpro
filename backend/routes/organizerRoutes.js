const express = require("express");
const {
  listMyEvents,
  getMyEvent,
  createEvent,
  updateEvent,
  changeStatus,
  deleteEvent,
  createTicketType,
  updateTicketType,
  deleteTicketType,
} = require("../controllers/organizerEventController");
const authenticate = require("../middleware/authenticate");
const requireRole = require("../middleware/requireRole");

const router = express.Router();

// Everything here is for logged-in organizers only
router.use(authenticate, requireRole("ORGANIZER"));

router.get("/events", listMyEvents);
router.post("/events", createEvent);
router.get("/events/:id", getMyEvent);
router.put("/events/:id", updateEvent);
router.patch("/events/:id/status", changeStatus);
router.delete("/events/:id", deleteEvent);

router.post("/events/:id/ticket-types", createTicketType);
router.put("/events/:id/ticket-types/:typeId", updateTicketType);
router.delete("/events/:id/ticket-types/:typeId", deleteTicketType);

module.exports = router;