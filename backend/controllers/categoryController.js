const prisma = require("../lib/prisma");

// GET /api/categories
async function listCategories(req, res) {
  const categories = await prisma.category.findMany({
    orderBy: { name: "asc" },
    select: { id: true, name: true },
  });
  res.json({ categories });
}

module.exports = { listCategories };