# EventPro testing guide

## Automatic API checks

Start the backend with `npm start` in `backend` (not `npm run dev`, because the auto-restart can
interrupt a check). In a second terminal, from `backend`:

    npm run check:all

| Script | What it proves |
|---|---|
| `check:auth` | Register, login, JWT, profile, role chosen at registration, ADMIN refused |
| `check:events` | Public events: search, filters, sorting, pagination, hidden drafts, availability |
| `check:organizer` | Organizer event and ticket type management, ownership, rule 7 |
| `check:orders` | Ordering, price computed by the server, no overselling under 12 simultaneous buyers |
| `check:tickets` | Ticket list, QR code images, ticket states |
| `check:cancel` | 24-hour cancellation rule, stock returned once, double cancel race |
| `check:checkin` | Check-in window, a ticket can be used once, 6 simultaneous scans |
| `check:analytics` | Sales, revenue, refunds, attendance and daily series |
| `check:admin` | Categories, moderation, platform statistics, admin-only access |
| `check:security` | Headers, CORS, role boundaries, forged tokens, input attacks, rate limits |

## Local testing settings

In `backend/.env`: `AUTH_RATE_LIMIT="100"` and `API_RATE_LIMIT="5000"`. The check scripts send many
requests. Production uses the defaults (10 logins and 300 requests per 15 minutes).
The security check fills the login limit on purpose, so restart the backend afterwards.

## Known limits

- Payments are simulated. Refunds only change the order status.
- The login token is stored in `localStorage`. An httpOnly cookie would be safer but needs extra work.
- `npm audit` findings in development tools do not ship to users.