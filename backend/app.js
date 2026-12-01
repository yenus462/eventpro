require("dotenv").config();
const express = require("express");
const helmet = require("helmet");
const cors = require("cors");

const { apiLimiter } = require("./middleware/rateLimiters");
const { notFound, errorHandler } = require("./middleware/errorHandler");
const authenticate = require("./middleware/authenticate");
const requireRole = require("./middleware/requireRole");
const healthRoutes = require("./routes/healthRoutes");
const authRoutes = require("./routes/authRoutes");
const categoryRoutes = require("./routes/categoryRoutes");
const eventRoutes = require("./routes/eventRoutes");
const organizerRoutes = require("./routes/organizerRoutes");
const checkInRoutes = require("./routes/checkInRoutes");
const organizerAnalyticsRoutes = require("./routes/organizerAnalyticsRoutes");
const orderRoutes = require("./routes/orderRoutes");
const ticketRoutes = require("./routes/ticketRoutes");
const adminCategoryRoutes = require("./routes/adminCategoryRoutes");
const adminEventRoutes = require("./routes/adminEventRoutes");
const adminStatsRoutes = require("./routes/adminStatsRoutes");

const app = express();

// The host (Render) puts one proxy in front of this server. Trusting it lets the
// rate limiter see each visitor's real address instead of the proxy's address.
app.set("trust proxy", 1);

// Security headers
app.use(helmet());

// Only our frontend may call this API from a browser.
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

// Auth and public routes
app.use("/api/auth", authRoutes);
app.use("/api/categories", categoryRoutes);
app.use("/api/events", eventRoutes);

// Organizer routes (each route requires login and the ORGANIZER role)
app.use("/api/organizer", organizerRoutes);
app.use("/api/organizer", checkInRoutes);
app.use("/api/organizer", organizerAnalyticsRoutes);

// Attendee routes (each router requires login and the ATTENDEE role)
app.use("/api/orders", orderRoutes);
app.use("/api/tickets", ticketRoutes);

// Admin routes: one guard protects everything under /api/admin
app.use("/api/admin", authenticate, requireRole("ADMIN"));
app.use("/api/admin/categories", adminCategoryRoutes);
app.use("/api/admin/events", adminEventRoutes);
app.use("/api/admin/stats", adminStatsRoutes);

// These two must stay last
app.use(notFound);
app.use(errorHandler);

module.exports = app;