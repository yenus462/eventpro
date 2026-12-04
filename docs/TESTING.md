# EventPro testing guide

## 1. Automatic API checks

Start the backend with `npm start` in `backend` (not `npm run dev`, because the auto-restart can
interrupt a check). In a second terminal, from `backend`:

    npm run check:all

| Script | What it proves |
|---|---|
| `check:auth` | Register, login, JWT, profile, role chosen at registration, ADMIN refused |
| `check:events` | Public events: search, filters, sorting, pagination, hidden drafts, availability |
| `check:organizer` | Organizer event and ticket type management, ownership, events with sales are never deleted |
| `check:orders` | Ordering, price computed by the server, no overselling under 12 simultaneous buyers |
| `check:tickets` | Ticket list, QR code images, ticket states |
| `check:cancel` | 24-hour cancellation rule, stock returned once, double cancel race |
| `check:checkin` | Check-in window, a ticket can be used once, 6 simultaneous scans |
| `check:analytics` | Sales, revenue, refunds, attendance and daily series |
| `check:admin` | Categories, moderation, platform statistics, admin-only access |
| `check:security` | Headers, CORS, role boundaries, forged tokens, input attacks, rate limits |

Local testing settings in `backend/.env`: `AUTH_RATE_LIMIT="100"` and `API_RATE_LIMIT="5000"`.
Production uses the defaults (10 logins and 300 requests per 15 minutes). The security check fills
the login limit on purpose, so restart the backend afterwards.

## 2. Frontend checks

From `frontend`:

    npm run lint
    npm run build

## 3. Manual test matrix

Demo accounts: `attendee@example.com`, `organizer@example.com` and `admin@eventpro.com`.

### Attendee
1. Register a new attendee, log out, log in again.
2. Browse events: search, category, city, date range, price range, sort, include past events.
3. Copy a filtered address into a new tab: the same filters load.
4. Open an event, check ticket types and status badges.
5. Buy 2 tickets (check the 10 ticket limit), pay, see the order page and QR codes.
6. Scan a QR code with a phone: it shows `EP-...`.
7. Cancel the order: tickets show Cancelled and stock returns on the event page.
8. Open My Tickets: Upcoming, Past and Orders tabs.
9. Try `/organizer` and `/admin`: you are sent home.

### Organizer
1. Create an event, add ticket types, publish it.
2. Try invalid cases: sales ending after the event, capacity below sold, price change after a sale.
3. Check Attendees (filters and search) and Analytics (7, 30 and 90 days).
4. Check-in: manual code, double scan (refused), wrong event (refused), camera scan.
5. Unpublish is blocked after a sale. Cancel the event. Delete works only without sales.
6. A second organizer cannot open the first organizer's event.

### Admin
1. Overview numbers move after purchases and cancellations.
2. Unpublish and cancel an event from Events. Filters, search and pagination work.
3. Categories: add, rename, duplicate refused, delete only when empty.

### Cross-cutting
1. Refresh every page while logged in: the session stays.
2. Edit the token in Local Storage: you are logged out.
3. Stop the backend: pages show an error with Try again. Start it: Try again works.
4. Switch the browser to offline: the banner appears.
5. Widths 375, 768 and 1280: no sideways overflow except tables in their own box.
6. Keyboard only: every control reachable, visible focus outline, skip link works.
7. Lighthouse accessibility score is 90 or higher on Home and Events.

### Two browsers at once
1. Create a ticket type with capacity 1. Open the checkout in two browsers as two different attendees.
2. Press Pay in both at the same moment: one succeeds, the other sees a "taken" message.

## 4. Known limits

- Payments are simulated. Refunds only change the order status.
- The login token is stored in `localStorage`. An httpOnly cookie would be safer but needs extra work.
- Images are links, not uploads, because the free hosting has no permanent disk.
- No emails are sent.