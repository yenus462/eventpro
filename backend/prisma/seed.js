// Seed script: inserts starting data for EventPro. Safe to run more than once.

require("dotenv").config();
const bcrypt = require("bcrypt");
const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();
const SALT_ROUNDS = 10;

const categoryNames = ["Music", "Technology", "Business", "Sports", "Arts and Culture"];

// Event dates are relative to today, so the demo data never goes out of date
function daysFromNow(days, hour) {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + days);
  date.setUTCHours(hour, 0, 0, 0);
  return date;
}

const sampleEvents = [
  {
    title: "Addis Tech Summit",
    description:
      "A one-day conference for developers, founders and students with talks on software, AI and startups.",
    venue: "Millennium Hall",
    city: "Addis Ababa",
    category: "Technology",
    startDay: 21,
    ticketTypes: [
      { name: "General", priceCents: 1500, capacity: 200 },
      { name: "VIP", priceCents: 4500, capacity: 30 },
    ],
  },
  {
    title: "Sunset Live Concert",
    description: "An open-air evening of live music with local bands and a headline performance.",
    venue: "Bahir Dar Stadium",
    city: "Bahir Dar",
    category: "Music",
    startDay: 14,
    ticketTypes: [
      { name: "Standard", priceCents: 800, capacity: 500 },
      { name: "Front Row", priceCents: 2500, capacity: 50 },
    ],
  },
  {
    title: "City Business Networking Night",
    description: "Meet founders, investors and professionals. Light refreshments included.",
    venue: "Skylight Hotel",
    city: "Addis Ababa",
    category: "Business",
    startDay: 9,
    ticketTypes: [{ name: "Entry", priceCents: 1000, capacity: 80 }],
  },
];

async function seedUsers() {
  const adminPassword = process.env.ADMIN_PASSWORD;
  if (!adminPassword || adminPassword.length < 8) {
    throw new Error("Set ADMIN_PASSWORD in backend/.env (at least 8 characters) before seeding.");
  }

  const users = [
    { name: "EventPro Admin", email: "admin@eventpro.com", password: adminPassword, role: "ADMIN", phone: "0911000000" },
    { name: "Demo Organizer", email: "organizer@example.com", password: "Organizer1234", role: "ORGANIZER", phone: "0911000001" },
    { name: "Demo Attendee", email: "attendee@example.com", password: "Attendee1234", role: "ATTENDEE", phone: "0911000002" },
  ];

  for (const u of users) {
    await prisma.user.upsert({
      where: { email: u.email },
      update: {},
      create: {
        name: u.name,
        email: u.email,
        passwordHash: await bcrypt.hash(u.password, SALT_ROUNDS),
        phone: u.phone,
        role: u.role,
      },
    });
  }
}

async function seedCategories() {
  for (const name of categoryNames) {
    await prisma.category.upsert({ where: { name }, update: {}, create: { name } });
  }
}

async function seedEvents() {
  const organizer = await prisma.user.findUnique({ where: { email: "organizer@example.com" } });

  for (const e of sampleEvents) {
    const exists = await prisma.event.findFirst({ where: { title: e.title } });
    if (exists) continue;

    const category = await prisma.category.findUnique({ where: { name: e.category } });
    const startsAt = daysFromNow(e.startDay, 15);
    const endsAt = daysFromNow(e.startDay, 20);

    await prisma.event.create({
      data: {
        title: e.title,
        description: e.description,
        venue: e.venue,
        city: e.city,
        startsAt,
        endsAt,
        status: "PUBLISHED",
        organizerId: organizer.id,
        categoryId: category.id,
        ticketTypes: {
          create: e.ticketTypes.map((t) => ({
            name: t.name,
            priceCents: t.priceCents,
            capacity: t.capacity,
            saleStart: daysFromNow(-1, 0),
            saleEnd: endsAt,
          })),
        },
      },
    });
  }
}

async function main() {
  await seedUsers();
  await seedCategories();
  await seedEvents();

  console.log("Seed finished:", {
    users: await prisma.user.count(),
    categories: await prisma.category.count(),
    events: await prisma.event.count(),
    ticketTypes: await prisma.ticketType.count(),
  });
}

main()
  .catch((error) => {
    console.error("Seed failed:", error.message);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });