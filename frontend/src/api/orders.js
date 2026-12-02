import api from "./client";

// items: [{ ticketTypeId, quantity }]. Returns the new order.
export async function createOrder(eventId, items) {
  const response = await api.post("/orders", { eventId, items });
  return response.data.order;
}

export async function fetchMyOrders() {
  const response = await api.get("/orders/me");
  return response.data.orders;
}

export async function fetchOrder(id) {
  const response = await api.get("/orders/" + id);
  return response.data.order;
}

// Returns { order, refundCents, message }
export async function cancelOrder(id) {
  const response = await api.post("/orders/" + id + "/cancel");
  return response.data;
}