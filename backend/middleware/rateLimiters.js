require("dotenv").config();
const rateLimit = require("express-rate-limit");

// Login and register attempts allowed per 15 minutes per IP (production default: 10).
const authLimit = Number(process.env.AUTH_RATE_LIMIT) || 10;

// Requests allowed for the whole API per 15 minutes per IP (production default: 300).
// For local testing, set API_RATE_LIMIT in .env, because the check scripts send many requests.
const apiLimit = Number(process.env.API_RATE_LIMIT) || 300;

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: apiLimit,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: { message: "Too many requests. Please try again later." } },
});

// Strict limit for login and register
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: authLimit,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: {
    error: { message: "Too many login attempts. Please try again in 15 minutes." },
  },
});

module.exports = { apiLimiter, authLimiter, authLimit, apiLimit };