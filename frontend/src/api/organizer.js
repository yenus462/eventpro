import api from "./client";

function clean(params) {
  const result = {};
  for (const [key, value] of Object.entries(params || {})) {
    if (value !== "" && value !== undefined && value !== null) result[key] = value;
  }
  return result;
}

// ---------- Overview and events ----------
export async function fetchOrganizerStats(days) {
  const response = await api.get("/organizer/stats", { params: { days } });
  return response.data.stats;
}

export async function fetchMyEvents() {
  const response = await api.get("/organizer/events");
  return response.data.events;
}

export async function fetchMyEvent(id) {
  const response = await api.get("/organizer/events/" + id);
  return response.data.event;
}

export async function createEvent(body) {
  const response = await api.post("/organizer/events", body);
  return response.data.event;
}

export async function updateEvent(id, body) {
  const response = await api.put("/organizer/events/" + id, body);
  return response.data.event;
}

// action is "publish", "unpublish" or "cancel"
export async function changeEventStatus(id, action) {
  const response = await api.patch("/organizer/events/" + id + "/status", { action });
  return response.data.event;
}

export async function deleteEvent(id) {
  const response = await api.delete("/organizer/events/" + id);
  return response.data;
}

// ---------- Ticket types (each call returns the updated event) ----------
export async function createTicketType(eventId, body) {
  const response = await api.post("/organizer/events/" + eventId + "/ticket-types", body);
  return response.data.event;
}

export async function updateTicketType(eventId, typeId, body) {
  const response = await api.put("/organizer/events/" + eventId + "/ticket-types/" + typeId, body);
  return response.data.event;
}

export async function deleteTicketType(eventId, typeId) {
  const response = await api.delete("/organizer/events/" + eventId + "/ticket-types/" + typeId);
  return response.data.event;
}

// ---------- Analytics, attendees and check-in ----------
// Returns { event, summary, ticketTypes, days, salesByDay }
export async function fetchEventAnalytics(id, days) {
  const response = await api.get("/organizer/events/" + id + "/analytics", { params: { days } });
  return response.data;
}

// params: state (valid, used, cancelled), search, page, pageSize. Returns { attendees, pagination }
export async function fetchAttendees(id, params) {
  const response = await api.get("/organizer/events/" + id + "/attendees", { params: clean(params) });
  return response.data;
}

// Returns { totalTickets, checkedIn, remaining, cancelledTickets, attendanceRate, checkInStatus }
export async function fetchCheckInStats(id) {
  const response = await api.get("/organizer/events/" + id + "/check-in/stats");
  return response.data.stats;
}

// Returns { result, ticket: { code, ticketType, attendee, checkedInAt } }
export async function checkInTicket(id, code) {
  const response = await api.post("/organizer/events/" + id + "/check-in", { code });
  return response.data;
}