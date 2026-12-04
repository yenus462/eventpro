import api from "./client";

function clean(params) {
  const result = {};
  for (const [key, value] of Object.entries(params || {})) {
    if (value !== "" && value !== undefined && value !== null) result[key] = value;
  }
  return result;
}

// Platform statistics. Returns the "stats" object from the server.
export async function fetchAdminStats(days) {
  const response = await api.get("/admin/stats", { params: { days } });
  return response.data.stats;
}

// params: status, categoryId, search, page, pageSize. Returns { events, pagination }
export async function fetchAdminEvents(params) {
  const response = await api.get("/admin/events", { params: clean(params) });
  return response.data;
}

// action is "unpublish" or "cancel". Returns the updated event.
export async function moderateEvent(id, action) {
  const response = await api.patch("/admin/events/" + id + "/status", { action });
  return response.data.event;
}

// Returns [{ id, name, eventCount }, ...]
export async function fetchAdminCategories() {
  const response = await api.get("/admin/categories");
  return response.data.categories;
}

export async function createCategory(name) {
  const response = await api.post("/admin/categories", { name });
  return response.data.category;
}

export async function renameCategory(id, name) {
  const response = await api.put("/admin/categories/" + id, { name });
  return response.data.category;
}

export async function deleteCategory(id) {
  const response = await api.delete("/admin/categories/" + id);
  return response.data;
}