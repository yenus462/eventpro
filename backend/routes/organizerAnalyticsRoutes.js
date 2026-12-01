const express = require("express");
const { eventAnalytics, organizerStats } = require("../controllers/organizerAnalyticsController");
const authenticate = require("../middleware/authenticate");
const requireRole = require("../middleware/requireRole");

const router = express.Router();

const guard = [authenticate, requireRole("ORGANIZER")];

router.get("/stats", guard, organizerStats);
router.get("/events/:id/analytics", guard, eventAnalytics);

module.exports = router;