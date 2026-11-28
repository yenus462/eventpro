require("dotenv").config();
const express = require("express");
const helmet = require("helmet");
const cors = require("cors");

const { apiLimiter } = require("./middleware/rateLimiters");
const { notFound, errorHandler } = require("./middleware/errorHandler");
const healthRoutes = require("./routes/healthRoutes");

const app = express();

// The host (Render) puts one proxy in front of this server. Trusting it lets the
// rate limiter see each visitor's real address instead of the proxy's address.
app.set("trust proxy", 1);

// Security headers
app.use(helmet());

// Only our frontend may call this API from a browser.
// A trailing slash is removed, because browsers send the origin without one.
const frontendUrl = (process.env.FRONTEND_URL || "http://localhost:5173").replace(/\/+$/, "");
app.use(cors({ origin: frontendUrl }));

// Read JSON bodies, but refuse very large ones
app.use(express.json({ limit: "10kb" }));

// Home page of the API
app.get("/", (req, res) => {
  res.send("EventPro API is running");
});

// Health checks are registered before the rate limiter
app.use("/api/health", healthRoutes);

// Everything else under /api shares the general rate limit
app.use("/api", apiLimiter);

// Task 4 onward adds routes here

// These two must stay last
app.use(notFound);
app.use(errorHandler);

module.exports = app;