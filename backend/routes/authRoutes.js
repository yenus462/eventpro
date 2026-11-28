const express = require("express");
const { register, login, me, updateMe } = require("../controllers/authController");
const authenticate = require("../middleware/authenticate");
const { authLimiter } = require("../middleware/rateLimiters");

const router = express.Router();

router.post("/register", authLimiter, register);
router.post("/login", authLimiter, login);

router.get("/me", authenticate, me);
router.patch("/me", authenticate, updateMe);

module.exports = router;