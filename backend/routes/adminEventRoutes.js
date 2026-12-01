const express = require("express");
const { listEvents, moderateEvent } = require("../controllers/adminEventController");

const router = express.Router();

router.get("/", listEvents);
router.patch("/:id/status", moderateEvent);

module.exports = router;