import api from "./client";

// scope is "upcoming", "past" or empty for all. Returns a list of tickets.
export async function fetchMyTickets(scope) {
  const response = await api.get("/tickets/me", { params: scope ? { scope } : {} });
  return response.data.tickets;
}

// Returns { ticket, qrDataUrl }. qrDataUrl can be used directly as an image source.
export async function fetchTicketQr(code) {
  const response = await api.get("/tickets/" + code + "/qr");
  return response.data;
}