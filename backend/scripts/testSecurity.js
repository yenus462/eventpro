// Security checks against the running API (npm start must be running).
// It uses the seeded demo accounts and fake tokens built here.
// Usage:  npm run check:security
// It runs LAST, because it deliberately fills the login rate limit.

require("dotenv").config();
const jwt = require("jsonwebtoken");
const prisma = require("../lib/prisma");

const BASE = "http://localhost:" + (process.env.PORT || 5000) + "/api";
const FRONTEND = process.env.FRONTEND_URL || "http://localhost:5173";
const AUTH_LIMIT = Number(process.env.AUTH_RATE_LIMIT) || 10;
const LEAK_REGEX = /passwordhash|"password"/i;

let passed = 0;
let failed = 0;

function check(name, condition, extra) {
  if (condition) {
    passed++;
    console.log("PASS  " + name);
  } else {
    failed++;
    console.log("FAIL  " + name + (extra ? "  -> " + extra : ""));
  }
}

async function raw(method, url, { body, token, headers = {}, rawBody } = {}) {
  const h = { ...headers };
  if (body !== undefined || rawBody !== undefined) h["Content-Type"] = "application/json";
  if (token) h.Authorization = "Bearer " + token;

  const res = await fetch(url, {
    method,
    headers: h,
    body: rawBody !== undefined ? rawBody : body !== undefined ? JSON.stringify(body) : undefined,
  });

  const text = await res.text();
  let data = null;
  try {
    data = JSON.parse(text);
  } catch (error) {
    data = null;
  }
  return { status: res.status, headers: res.headers, text, data };
}

async function main() {
  if (!process.env.ADMIN_PASSWORD) {
    console.log("ADMIN_PASSWORD is not set in .env, cannot run.");
    process.exit(1);
  }

  const stamp = Date.now();
  const secret = process.env.JWT_SECRET;

  try {
    // ---------- Headers ----------
    const health = await raw("GET", BASE + "/health");
    check("health check returns 200", health.status === 200, "got " + health.status);
    check("X-Powered-By header is hidden", !health.headers.has("x-powered-by"));
    check("X-Content-Type-Options is nosniff", health.headers.get("x-content-type-options") === "nosniff");
    check("Content-Security-Policy header is present", health.headers.has("content-security-policy"));

    const dbHealth = await raw("GET", BASE + "/health/db");
    check("database health check says connected", dbHealth.status === 200 && dbHealth.data && dbHealth.data.database === "connected");

    // The health routes sit before the limiter, so we look at a limited route
    const limited = await raw("GET", BASE + "/categories");
    check("rate limit headers are present", limited.headers.has("ratelimit") || limited.headers.has("ratelimit-policy"));

    // ---------- CORS ----------
    const allowed = await raw("GET", BASE + "/health", { headers: { Origin: FRONTEND } });
    check("CORS allows the frontend origin", allowed.headers.get("access-control-allow-origin") === FRONTEND);
    const blocked = await raw("GET", BASE + "/health", { headers: { Origin: "http://evil.example.com" } });
    const blockedValue = blocked.headers.get("access-control-allow-origin");
    check("CORS does not allow other origins", blockedValue !== "http://evil.example.com" && blockedValue !== "*");

    // ---------- Logins ----------
    const login = (email, password) => raw("POST", BASE + "/auth/login", { body: { email, password } });
    const attLogin = await login("attendee@example.com", "Attendee1234");
    const orgLogin = await login("organizer@example.com", "Organizer1234");
    const admLogin = await login("admin@eventpro.com", process.env.ADMIN_PASSWORD);
    const attToken = attLogin.data && attLogin.data.token;
    const orgToken = orgLogin.data && orgLogin.data.token;
    const admToken = admLogin.data && admLogin.data.token;

    if (!attToken || !orgToken || !admToken) {
      console.log("Could not log in as the three seeded accounts. Restart the server, and check the seed and ADMIN_PASSWORD.");
      process.exitCode = 1;
      return;
    }

    // ---------- No secrets in responses ----------
    const urls = [
      ["/auth/me", attToken],
      ["/events", null],
      ["/orders/me", attToken],
      ["/tickets/me", attToken],
      ["/organizer/events", orgToken],
      ["/organizer/stats", orgToken],
      ["/admin/events", admToken],
      ["/admin/stats", admToken],
    ];
    let leaked = false;
    for (const [path, token] of urls) {
      const r = await raw("GET", BASE + path, { token });
      if (LEAK_REGEX.test(r.text)) leaked = true;
    }
    check("no response contains passwordHash or password fields", !leaked);
    check("login responses contain no password data", !LEAK_REGEX.test(attLogin.text) && !LEAK_REGEX.test(admLogin.text));

    // ---------- Role boundaries ----------
    const matrix = [
      ["GET", "/organizer/events", null, 401],
      ["GET", "/organizer/events", attToken, 403],
      ["GET", "/organizer/events", admToken, 403],
      ["GET", "/organizer/stats", attToken, 403],
      ["GET", "/organizer/events/1/attendees", attToken, 403],
      ["POST", "/organizer/events/1/check-in", attToken, 403],
      ["GET", "/orders/me", null, 401],
      ["GET", "/orders/me", orgToken, 403],
      ["GET", "/orders/me", admToken, 403],
      ["GET", "/tickets/me", orgToken, 403],
      ["POST", "/orders", orgToken, 403],
      ["POST", "/orders", admToken, 403],
      ["GET", "/admin/stats", null, 401],
      ["GET", "/admin/stats", attToken, 403],
      ["GET", "/admin/stats", orgToken, 403],
      ["GET", "/admin/events", orgToken, 403],
      ["GET", "/admin/categories", attToken, 403],
    ];
    for (const [method, path, token, expected] of matrix) {
      const who = token === attToken ? "attendee" : token === orgToken ? "organizer" : token === admToken ? "admin" : "no login";
      const r = await raw(method, BASE + path, { token, body: method === "POST" ? {} : undefined });
      check(method + " " + path + " as " + who + " returns " + expected, r.status === expected, "got " + r.status);
    }

    // ---------- Token attacks ----------
    const attId = String(jwt.decode(attToken).sub);
    const probe = (token) => raw("GET", BASE + "/admin/stats", { token });

    const forged = jwt.sign({ role: "ADMIN" }, "a-completely-wrong-secret-that-is-long-enough", { subject: "1", algorithm: "HS256" });
    check("token signed with a wrong secret is rejected (401)", (await probe(forged)).status === 401);

    const expired = jwt.sign({ role: "ADMIN" }, secret, { subject: "1", expiresIn: -60, algorithm: "HS256" });
    check("expired token is rejected (401)", (await probe(expired)).status === 401);

    const noneToken =
      Buffer.from(JSON.stringify({ alg: "none", typ: "JWT" })).toString("base64url") + "." +
      Buffer.from(JSON.stringify({ sub: "1", role: "ADMIN" })).toString("base64url") + ".";
    check('token with algorithm "none" is rejected (401)', (await probe(noneToken)).status === 401);

    const hs512 = jwt.sign({ role: "ADMIN" }, secret, { subject: "1", algorithm: "HS512" });
    check("token with a different algorithm is rejected (401)", (await probe(hs512)).status === 401);

    const claimsAdmin = jwt.sign({ role: "ADMIN" }, secret, { subject: attId, algorithm: "HS256" });
    check("an attendee token claiming ADMIN is still blocked (403)", (await probe(claimsAdmin)).status === 403);

    const ghost = jwt.sign({ role: "ADMIN" }, secret, { subject: "999999999", algorithm: "HS256" });
    check("a valid token for a user that does not exist is rejected (401)", (await probe(ghost)).status === 401);

    const basic = await raw("GET", BASE + "/auth/me", { headers: { Authorization: "Basic abc" } });
    check("non-Bearer authorization is rejected (401)", basic.status === 401);

    // ---------- Input attacks ----------
    const big = await raw("POST", BASE + "/auth/login", { body: { email: "a@b.co", password: "x".repeat(20000) } });
    check("oversized body is refused (413)", big.status === 413, "got " + big.status);

    const badJson = await raw("POST", BASE + "/auth/login", { rawBody: "{ not valid json" });
    check("malformed JSON returns 400 with a safe message", badJson.status === 400 && badJson.data && badJson.data.error);

    const sql = await login("' OR '1'='1", "' OR '1'='1");
    check("SQL-style login does not log anyone in", sql.status === 400 || sql.status === 401, "got " + sql.status);

    const objectEmail = await raw("POST", BASE + "/auth/login", { body: { email: { contains: "" }, password: "Attendee1234" } });
    check("an object instead of text for email is refused", objectEmail.status === 400 || objectEmail.status === 401);

    const sqlSearch = await raw("GET", BASE + "/events?search=" + encodeURIComponent("' OR 1=1 --"));
    check("SQL-style search is harmless (200, no events)", sqlSearch.status === 200 && sqlSearch.data.events.length === 0, "got " + sqlSearch.status);

    const stackLeak = await raw("GET", BASE + "/events/abc");
    check("error responses never include stack traces", !/\bat\s+\S+\s+\(.*:\d+:\d+\)/.test(stackLeak.text));

    const missing = await raw("GET", BASE + "/does-not-exist");
    check("unknown route returns 404 JSON", missing.status === 404 && missing.data && missing.data.error);

    // ---------- Registration cannot create an admin ----------
    const reg = (extra) =>
      raw("POST", BASE + "/auth/register", {
        body: { name: "Sec Test", email: "sec-" + stamp + "-" + Math.random().toString(36).slice(2, 8) + "@example.com", phone: "0911000004", password: "Test1234pass", ...extra },
      });
    check("registering as ADMIN is refused (400)", (await reg({ role: "ADMIN" })).status === 400);
    const organizer = await reg({ role: "ORGANIZER", id: 1 });
    check("registering as ORGANIZER works, and a supplied id is ignored", organizer.status === 201 && organizer.data.user.role === "ORGANIZER" && organizer.data.user.id !== 1);

    // ---------- Rate limit (fills the login limit on purpose) ----------
    let limitedNow = false;
    for (let i = 0; i < AUTH_LIMIT + 5; i++) {
      const r = await login("ratelimit@example.com", "WrongPassword1");
      if (r.status === 429) {
        limitedNow = true;
        break;
      }
    }
    check("repeated login attempts are rate limited (429)", limitedNow);
    console.log("NOTE  The login limit is now used up. Restart the backend before using the app or other checks.");
  } finally {
    await prisma.user.deleteMany({ where: { email: { startsWith: "sec-" + stamp } } });
    await prisma.$disconnect();
  }

  console.log("\nResult: " + passed + " passed, " + failed + " failed");
  process.exit(failed === 0 && process.exitCode !== 1 ? 0 : 1);
}

main().catch((error) => {
  console.error("Could not run the checks. Is the server running? ", error.message);
  process.exit(1);
});