const express = require("express");
const { platformStats } = require("../controllers/adminStatsController");

const router = express.Router();

router.get("/", platformStats);

module.exports = router;