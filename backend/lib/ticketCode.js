const AppError = require("./AppError");

// Ticket codes look like EP-3FA9C01B22D4E7A1
const CODE_REGEX = /^EP-[0-9A-F]{16}$/;

// Accepts any letter case, and refuses anything that is not our format
function readCode(value) {
  const code = typeof value === "string" ? value.trim().toUpperCase() : "";
  if (!CODE_REGEX.test(code)) throw new AppError("Ticket code is not valid.", 400);
  return code;
}

module.exports = { CODE_REGEX, readCode };