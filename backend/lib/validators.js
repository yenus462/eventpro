const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_REGEX = /^[0-9+\-\s]{7,15}$/;
const PASSWORD_MIN = 8;
const PASSWORD_MAX = 72;

// Roles a person may choose when registering. ADMIN is not allowed here.
const SELF_ASSIGNABLE_ROLES = ["ATTENDEE", "ORGANIZER"];

function cleanText(value) {
  return typeof value === "string" ? value.trim() : "";
}

function checkName(name, errors) {
  if (name.length < 2 || name.length > 100) {
    errors.push("Name must be between 2 and 100 characters.");
  }
}

function checkPhone(phone, errors) {
  if (!PHONE_REGEX.test(phone)) {
    errors.push("Phone must be 7 to 15 digits (you may use + - and spaces).");
  }
}

// Turns "3" into 3, or returns null if it is not a positive whole number
function parseId(value) {
  const number = Number(value);
  return Number.isInteger(number) && number > 0 ? number : null;
}

function validateRegister(body) {
  const errors = [];

  const name = cleanText(body.name);
  const email = cleanText(body.email).toLowerCase();
  const phone = cleanText(body.phone);
  const password = typeof body.password === "string" ? body.password : "";
  const role = body.role === undefined ? "ATTENDEE" : body.role;

  checkName(name, errors);
  if (!EMAIL_REGEX.test(email) || email.length > 254) {
    errors.push("Please enter a valid email address.");
  }
  checkPhone(phone, errors);
  if (password.length < PASSWORD_MIN) {
    errors.push("Password must be at least 8 characters.");
  } else if (password.length > PASSWORD_MAX) {
    errors.push("Password must be at most 72 characters.");
  }
  if (!SELF_ASSIGNABLE_ROLES.includes(role)) {
    errors.push("Role must be ATTENDEE or ORGANIZER.");
  }

  return { errors, values: { name, email, phone, password, role } };
}

function validateLogin(body) {
  const errors = [];

  const email = cleanText(body.email).toLowerCase();
  const password = typeof body.password === "string" ? body.password : "";

  if (!email) errors.push("Email is required.");
  if (!password) errors.push("Password is required.");
  if (password.length > PASSWORD_MAX) errors.push("Password is too long.");

  return { errors, values: { email, password } };
}

// Profile updates: only name and phone. Anything else in the body is ignored.
function validateProfile(body) {
  const errors = [];
  const name = cleanText(body.name);
  const phone = cleanText(body.phone);

  checkName(name, errors);
  checkPhone(phone, errors);

  return { errors, values: { name, phone } };
}

module.exports = { validateRegister, validateLogin, validateProfile, parseId, cleanText };