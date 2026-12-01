const express = require("express");
const { checkIn, checkInStats, listAttendees } = require("../controllers/checkInController");
const authenticate = require("../middleware/authenticate");
const requireRole = require("../middleware/requireRole");

const router = express.Router();

// The guard is attached to each route, so this router only checks logins for its own paths
const guard = [authenticate, requireRole("ORGANIZER")];

router.post("/events/:id/check-in", guard, checkIn);
router.get("/events/:id/check-in/stats", guard, checkInStats);
router.get("/events/:id/attendees", guard, listAttendees);

module.exports = router;