const express = require("express");
const { listMyTickets, getMyTicket, getTicketQr } = require("../controllers/ticketController");
const authenticate = require("../middleware/authenticate");
const requireRole = require("../middleware/requireRole");

const router = express.Router();

// Only logged-in attendees see their tickets
router.use(authenticate, requireRole("ATTENDEE"));

// "/me" must come before "/:code", or "me" would be read as a ticket code
router.get("/me", listMyTickets);
router.get("/:code", getMyTicket);
router.get("/:code/qr", getTicketQr);

module.exports = router;