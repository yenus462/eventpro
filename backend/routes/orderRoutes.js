const express = require("express");
const { createOrder, listMyOrders, getMyOrder, cancelOrder } = require("../controllers/orderController");
const authenticate = require("../middleware/authenticate");
const requireRole = require("../middleware/requireRole");

const router = express.Router();

// Only logged-in attendees can buy tickets and see their orders
router.use(authenticate, requireRole("ATTENDEE"));

router.post("/", createOrder);
router.get("/me", listMyOrders);
router.get("/:id", getMyOrder);
router.post("/:id/cancel", cancelOrder);

module.exports = router;