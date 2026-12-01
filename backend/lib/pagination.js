const AppError = require("./AppError");

function readPositiveInt(value, fallback, label) {
  if (value === undefined) return fallback;
  const number = Number(value);
  if (!Number.isInteger(number) || number < 1) {
    throw new AppError(label + " must be a positive whole number.", 400);
  }
  return number;
}

// Reads ?page= and ?pageSize= from the query string. The page size is capped.
function readPagination(query, defaultSize = 20, maxSize = 100) {
  const page = readPositiveInt(query.page, 1, "page");
  const pageSize = Math.min(readPositiveInt(query.pageSize, defaultSize, "pageSize"), maxSize);
  return { page, pageSize, skip: (page - 1) * pageSize, take: pageSize };
}

function pageInfo(page, pageSize, total) {
  return { page, pageSize, total, totalPages: Math.ceil(total / pageSize) };
}

module.exports = { readPagination, pageInfo };