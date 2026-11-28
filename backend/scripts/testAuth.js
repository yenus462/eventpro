// Checks the auth API end to end. The server must be running (npm start).
// Usage:  npm run check:auth

require("dotenv").config();
const prisma = require("../lib/prisma");

const BASE = "http://localhost:" + (process.env.PORT || 5000) + "/api";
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

async function call(method, path, body, token) {
  const headers = { "Content-Type": "application/json" };
  if (token) headers.Authorization = "Bearer " + token;

  const res = await fetch(BASE + path, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  let data = null;
  try {
    data = await res.json();
  } catch (error) {
    data = null;
  }
  return { status: res.status, data };
}

function userOf(response) {
  return response.data && response.data.user ? response.data.user : {};
}

async function main() {
  const stamp = Date.now();
  const attendeeEmail = "auth-att-" + stamp + "@example.com";
  const organizerEmail = "auth-org-" + stamp + "@example.com";
  const password = "Test1234pass";

  try {
    // Registration
    const regAtt = await call("POST", "/auth/register", {
      name: "Test Attendee", email: attendeeEmail, phone: "0911000009", password,
    });
    check("register attendee returns 201", regAtt.status === 201, "got " + regAtt.status);
    check("default role is ATTENDEE", userOf(regAtt).role === "ATTENDEE");
    check("register returns a token", typeof (regAtt.data && regAtt.data.token) === "string");
    check("register response has no password data", !JSON.stringify(regAtt.data).toLowerCase().includes("password"));

    const regOrg = await call("POST", "/auth/register", {
      name: "Test Organizer", email: organizerEmail, phone: "0911000008", password, role: "ORGANIZER",
    });
    check("register organizer returns 201", regOrg.status === 201, "got " + regOrg.status);
    check("organizer role is saved", userOf(regOrg).role === "ORGANIZER");

    const regAdmin = await call("POST", "/auth/register", {
      name: "Sneaky Admin", email: "auth-adm-" + stamp + "@example.com", phone: "0911000007", password, role: "ADMIN",
    });
    check("registering as ADMIN is refused (400)", regAdmin.status === 400, "got " + regAdmin.status);

    const regBadRole = await call("POST", "/auth/register", {
      name: "Bad Role", email: "auth-bad-" + stamp + "@example.com", phone: "0911000007", password, role: { x: 1 },
    });
    check("object as role is refused (400)", regBadRole.status === 400, "got " + regBadRole.status);

    const dup = await call("POST", "/auth/register", {
      name: "Test Attendee", email: attendeeEmail, phone: "0911000009", password,
    });
    check("duplicate email returns 409", dup.status === 409, "got " + dup.status);

    const short = await call("POST", "/auth/register", {
      name: "Short Pass", email: "auth-short-" + stamp + "@example.com", phone: "0911000009", password: "abc123",
    });
    check("short password returns 400", short.status === 400, "got " + short.status);

    // Login
    const wrongPass = await call("POST", "/auth/login", { email: attendeeEmail, password: "WrongPassword1" });
    const unknown = await call("POST", "/auth/login", { email: "nobody" + stamp + "@example.com", password });
    check("wrong password returns 401", wrongPass.status === 401, "got " + wrongPass.status);
    check("unknown email returns 401", unknown.status === 401, "got " + unknown.status);
    check(
      "both failures use the same message",
      wrongPass.data && unknown.data && wrongPass.data.error.message === unknown.data.error.message
    );

    const login = await call("POST", "/auth/login", { email: attendeeEmail, password });
    const token = login.data && login.data.token;
    check("login returns 200 and a token", login.status === 200 && typeof token === "string", "got " + login.status);

    // Current user
    const noToken = await call("GET", "/auth/me");
    check("/me without token returns 401", noToken.status === 401, "got " + noToken.status);
    const fake = await call("GET", "/auth/me", null, "not.a.real.token");
    check("/me with a fake token returns 401", fake.status === 401, "got " + fake.status);
    const me = await call("GET", "/auth/me", null, token);
    check("/me with a valid token returns the user", me.status === 200 && userOf(me).email === attendeeEmail);
    check("/me has no password data", !JSON.stringify(me.data).toLowerCase().includes("password"));

    // Profile update
    const upd = await call("PATCH", "/auth/me", { name: "  New Name  ", phone: "+251911000005", role: "ADMIN", email: "x@y.com" }, token);
    check("profile update returns 200", upd.status === 200, "got " + upd.status);
    check(
      "name trimmed, phone saved, role and email unchanged",
      userOf(upd).name === "New Name" && userOf(upd).phone === "+251911000005" &&
        userOf(upd).role === "ATTENDEE" && userOf(upd).email === attendeeEmail
    );
    const badPhone = await call("PATCH", "/auth/me", { name: "Valid Name", phone: "abc" }, token);
    check("invalid phone returns 400", badPhone.status === 400, "got " + badPhone.status);

    // Seeded admin
    if (process.env.ADMIN_PASSWORD) {
      const admin = await call("POST", "/auth/login", { email: "admin@eventpro.com", password: process.env.ADMIN_PASSWORD });
      check("seeded admin can log in with ADMIN role", admin.status === 200 && userOf(admin).role === "ADMIN", "got " + admin.status);
    }
  } finally {
    await prisma.user.deleteMany({ where: { email: { in: [attendeeEmail, organizerEmail] } } });
    await prisma.$disconnect();
  }

  console.log("\nResult: " + passed + " passed, " + failed + " failed");
  process.exit(failed === 0 ? 0 : 1);
}

main().catch((error) => {
  console.error("Could not run the checks. Is the server running? ", error.message);
  process.exit(1);
});