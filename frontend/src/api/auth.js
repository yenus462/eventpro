import api from "./client";

// Each function returns what the backend sent: { user, token } or { user }

export async function loginRequest(email, password) {
  const response = await api.post("/auth/login", { email, password });
  return response.data;
}

// role is "ATTENDEE" or "ORGANIZER"
export async function registerRequest(name, email, phone, password, role) {
  const response = await api.post("/auth/register", { name, email, phone, password, role });
  return response.data;
}

export async function meRequest() {
  const response = await api.get("/auth/me");
  return response.data;
}

export async function updateProfileRequest(name, phone) {
  const response = await api.patch("/auth/me", { name, phone });
  return response.data;
}