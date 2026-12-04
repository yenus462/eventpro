# EventPro security notes

## What protects the application

| Area | Protection |
|---|---|
| Passwords | Hashed with bcrypt (10 rounds), 8 to 72 characters, never returned by any endpoint |
| Login | One generic error message and a dummy hash comparison, so emails cannot be discovered |
| Sessions | JWT signed with HS256 only. The role is read from the database on every request |
| Roles | Attendee, organizer and admin routes are guarded on the server. Admin accounts exist only through the seed script |
| Ownership | Organizers reach only their own events. Attendees reach only their own orders and tickets. Someone else's id looks like "not found" |
| Overselling | One guarded database UPDATE raises the sold count only if capacity allows it, inside a transaction |
| Check-in | A guarded UPDATE marks a ticket used only if it is still unused |
| Input | Types and lengths are checked on every endpoint. Request bodies are limited to 10 KB |
| Headers | Helmet security headers, `X-Powered-By` removed |
| CORS | Only the frontend address is allowed |
| Rate limits | 300 requests and 10 logins per 15 minutes per visitor in production |
| Errors | One JSON shape. Unexpected errors are logged on the server and hidden from the user |
| Secrets | Only in environment variables. `.env` is never committed |
| QR codes | Contain only a random ticket code, no personal data |

## Verified by the automatic security check

Forged, expired, wrong-algorithm and "none" tokens, a valid token for a deleted user, an attendee
token claiming ADMIN, role boundaries on every route group, SQL-style input, oversized and
malformed bodies, mass assignment on register and profile, and rate limiting.

## Before deploying

- Use a new `JWT_SECRET` and a new strong admin password. Never reuse local ones.
- Never paste a database address or secret in chat, a screenshot or a file in the repository.
- Set `FRONTEND_URL` to the exact frontend address (no trailing slash).
- Do not set `AUTH_RATE_LIMIT` or `API_RATE_LIMIT` in production.

## Known limits

- The token lives in `localStorage`, so a script injected into the page could read it. React escapes
  output by default. An httpOnly cookie would be a stronger design.
- `npm audit` findings in development tools (eslint, vite, the Prisma CLI) do not ship to users.
- Payments are simulated, so no card data is ever handled.