# EventPro: requirements

## Goal
A web platform where organizers publish events and sell tickets, attendees buy tickets and receive QR codes, and organizers check attendees in at the entrance.

## Roles
- ATTENDEE: browses events, buys tickets, views and cancels own orders.
- ORGANIZER: creates and manages own events and ticket types, sees sales, checks attendees in.
- ADMIN: created by the seed script only. Manages categories and moderates events.

## Attendee features
1. Register, log in, edit profile
2. Browse published events, search, filter by category, date and price
3. View event details and ticket types with remaining availability
4. Buy tickets (simulated payment) and see the order
5. View My Tickets with a QR code for each ticket
6. Cancel an order within the allowed window

## Organizer features
1. Create, edit, publish, unpublish and cancel own events
2. Create ticket types (name, price, capacity, sale window)
3. See orders and attendees for own events
4. Check attendees in by scanning a QR code or entering a code
5. Dashboard with sales, revenue and attendance statistics

## Admin features
1. Manage categories
2. Unpublish or cancel any event
3. Platform statistics

## Business rules
1. A ticket type never sells more than its capacity, even under simultaneous purchases.
2. At most 10 tickets per order.
3. Tickets can be bought only for published events, inside the ticket's sale window, before the event ends.
4. Each ticket has a unique code. A ticket can be checked in once only.
5. Cancelling an order returns its tickets to stock. It is allowed only until 24 hours before the event starts.
6. Only the organizer who owns an event can edit it or check in its attendees.
7. An event with sold tickets can be cancelled but never deleted.
8. Organizer accounts are chosen at registration. Admin accounts exist only through the seed script.

## Security
1. Passwords hashed with bcrypt, never returned by any endpoint.
2. JWT authentication, with the role read from the database on every request.
3. Rate limiting, with a stricter limit on login and register.
4. Input validation and size limits on all inputs.
5. Secrets only in environment variables.

## Out of scope for version 1
Real payments, email sending, image uploads, maps, seat selection, refunds to real cards.