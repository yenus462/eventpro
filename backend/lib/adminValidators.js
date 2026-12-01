const { cleanText } = require("./validators");

// Checks the body of a category request: { "name": "Music" }
function validateCategoryName(body) {
  const errors = [];
  const name = cleanText(body.name);

  if (name.length < 2 || name.length > 50) {
    errors.push("Category name must be between 2 and 50 characters.");
  }

  return { errors, values: { name } };
}

module.exports = { validateCategoryName };