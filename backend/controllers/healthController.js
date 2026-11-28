const prisma = require("../lib/prisma");

// GET /api/health  (does not touch the database, so hosts can call it often)
function health(req, res) {
  res.json({ status: "ok", time: new Date().toISOString() });
}

// GET /api/health/db  (proves the database connection works)
async function healthDb(req, res) {
  await prisma.$queryRaw`SELECT 1`;
  res.json({ status: "ok", database: "connected" });
}

module.exports = { health, healthDb };