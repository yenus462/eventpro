import api from "./client";

// params can include: search, categoryId, city, from, to, minPrice, maxPrice (in cents),
// sort, past, page, pageSize. Empty values are skipped.
// Returns { events, pagination }
export async function fetchEvents(params = {}) {
  const clean = {};
  for (const [key, value] of Object.entries(params)) {
    if (value !== "" && value !== undefined && value !== null) clean[key] = value;
  }
  const response = await api.get("/events", { params: clean });
  return response.data;
}

export async function fetchEvent(id) {
  const response = await api.get("/events/" + id);
  return response.data.event;
}

// Returns [{ id, name }, ...]
export async function fetchCategories() {
  const response = await api.get("/categories");
  return response.data.categories;
}