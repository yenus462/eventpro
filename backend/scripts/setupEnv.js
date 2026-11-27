// Creates backend/.env. It asks for your PostgreSQL password and keeps it on your computer.
// Usage:  node scripts/setupEnv.js

const fs = require("fs");
const crypto = require("crypto");
const readline = require("readline");

const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
const ask = (q) => new Promise((resolve) => rl.question(q, resolve));

async function main() {
  if (fs.existsSync(".env")) {
    console.log(".env already exists. Delete it first if you want to create a new one.");
    rl.close();
    return;
  }

  const dbPassword = (await ask("Your local PostgreSQL password: ")).trim();
  const adminPassword = (await ask("A password for the EventPro admin account (8+ characters): ")).trim();
  rl.close();

  if (adminPassword.length < 8) {
    console.log("The admin password must be at least 8 characters.");
    return;
  }

  const lines = [
    'DATABASE_URL="postgresql://postgres:' + encodeURIComponent(dbPassword) + '@127.0.0.1:5432/eventpro?schema=public"',
    'ADMIN_PASSWORD="' + adminPassword + '"',
    'PORT="5000"',
    'FRONTEND_URL="http://localhost:5173"',
    'JWT_SECRET="' + crypto.randomBytes(48).toString("hex") + '"',
    'JWT_EXPIRES_IN="7d"',
    'AUTH_RATE_LIMIT="100"',
    "",
  ];
  fs.writeFileSync(".env", lines.join("\n"));
  console.log(".env created.");
}

main();