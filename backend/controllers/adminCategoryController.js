const prisma = require("../lib/prisma");
const AppError = require("../lib/AppError");
const { parseId } = require("../lib/validators");
const { validateCategoryName } = require("../lib/adminValidators");

function requireId(value) {
  const id = parseId(value);
  if (!id) throw new AppError("Category id must be a positive whole number.", 400);
  return id;
}

// Finds a category with the same name, ignoring upper and lower case
function findByName(name) {
  return prisma.category.findFirst({ where: { name: { equals: name, mode: "insensitive" } } });
}

// GET /api/admin/categories
async function listCategories(req, res) {
  const rows = await prisma.category.findMany({
    orderBy: { name: "asc" },
    select: { id: true, name: true, _count: { select: { events: true } } },
  });
  res.json({ categories: rows.map((c) => ({ id: c.id, name: c.name, eventCount: c._count.events })) });
}

// POST /api/admin/categories
async function createCategory(req, res) {
  const { errors, values } = validateCategoryName(req.body || {});
  if (errors.length > 0) throw new AppError(errors.join(" "), 400);

  if (await findByName(values.name)) {
    throw new AppError("A category with this name already exists.", 409);
  }

  const category = await prisma.category.create({ data: { name: values.name }, select: { id: true, name: true } });
  res.status(201).json({ category });
}

// PUT /api/admin/categories/:id
async function updateCategory(req, res) {
  const id = requireId(req.params.id);
  const { errors, values } = validateCategoryName(req.body || {});
  if (errors.length > 0) throw new AppError(errors.join(" "), 400);

  const current = await prisma.category.findUnique({ where: { id }, select: { id: true } });
  if (!current) throw new AppError("Category not found.", 404);

  const sameName = await findByName(values.name);
  if (sameName && sameName.id !== id) {
    throw new AppError("A category with this name already exists.", 409);
  }

  const category = await prisma.category.update({ where: { id }, data: { name: values.name }, select: { id: true, name: true } });
  res.json({ category });
}

// DELETE /api/admin/categories/:id
async function deleteCategory(req, res) {
  const id = requireId(req.params.id);

  const current = await prisma.category.findUnique({ where: { id }, select: { id: true } });
  if (!current) throw new AppError("Category not found.", 404);

  const eventCount = await prisma.event.count({ where: { categoryId: id } });
  if (eventCount > 0) {
    throw new AppError("This category still has events. Move them to another category first.", 409);
  }

  await prisma.category.delete({ where: { id } });
  res.json({ message: "Category deleted." });
}

module.exports = { listCategories, createCategory, updateCategory, deleteCategory };