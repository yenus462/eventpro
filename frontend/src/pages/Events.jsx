import { useCallback } from "react";
import { useSearchParams } from "react-router-dom";
import { useFetch } from "../hooks/useFetch";
import { usePageTitle } from "../hooks/usePageTitle";
import { fetchEvents, fetchCategories } from "../api/events";
import EventCard from "../components/EventCard";
import Pagination from "../components/Pagination";
import PageState from "../components/PageState";
import Icon from "../components/Icons";
import "./Events.css";

const PAGE_SIZE = 9;

// Turns the address-bar filters into the parameters the API expects.
// Prices are typed in whole currency units and sent as cents.
function toApiParams(params) {
  const api = { pageSize: PAGE_SIZE };

  for (const key of ["search", "categoryId", "city", "from", "to", "sort", "page"]) {
    const value = params.get(key);
    if (value) api[key] = value;
  }

  for (const key of ["minPrice", "maxPrice"]) {
    const value = params.get(key);
    if (value !== null && value !== "") {
      const number = Number(value);
      if (!Number.isNaN(number) && number >= 0) api[key] = Math.round(number * 100);
    }
  }

  if (params.get("past") === "true") api.past = "true";
  return api;
}

// The filter form. The parent gives it a new "key" whenever the address changes,
// so its fields always start from what the address says.
function FilterForm({ params, categories, onApply, onClear }) {
  const handleSubmit = (event) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const next = new URLSearchParams();

    for (const key of ["search", "categoryId", "city", "from", "to", "minPrice", "maxPrice", "sort"]) {
      const value = String(form.get(key) || "").trim();
      if (value) next.set(key, value);
    }
    if (form.get("past")) next.set("past", "true");

    onApply(next);
  };

  return (
    <form className="filters" onSubmit={handleSubmit}>
      <div className="filters-search">
        <Icon name="search" size={18} />
        <input
          type="text"
          name="search"
          placeholder="Search events, venues or cities"
          aria-label="Search events"
          maxLength="100"
          defaultValue={params.get("search") || ""}
        />
      </div>

      <div className="filters-grid">
        <div className="filter-field">
          <label htmlFor="f-category">Category</label>
          <select id="f-category" name="categoryId" defaultValue={params.get("categoryId") || ""}>
            <option value="">All categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        <div className="filter-field">
          <label htmlFor="f-city">City</label>
          <input id="f-city" type="text" name="city" maxLength="100" defaultValue={params.get("city") || ""} />
        </div>

        <div className="filter-field">
          <label htmlFor="f-from">From date</label>
          <input id="f-from" type="date" name="from" defaultValue={params.get("from") || ""} />
        </div>

        <div className="filter-field">
          <label htmlFor="f-to">To date</label>
          <input id="f-to" type="date" name="to" defaultValue={params.get("to") || ""} />
        </div>

        <div className="filter-field">
          <label htmlFor="f-min">Min price</label>
          <input id="f-min" type="number" name="minPrice" min="0" step="0.01" defaultValue={params.get("minPrice") || ""} />
        </div>

        <div className="filter-field">
          <label htmlFor="f-max">Max price</label>
          <input id="f-max" type="number" name="maxPrice" min="0" step="0.01" defaultValue={params.get("maxPrice") || ""} />
        </div>

        <div className="filter-field">
          <label htmlFor="f-sort">Sort by</label>
          <select id="f-sort" name="sort" defaultValue={params.get("sort") || ""}>
            <option value="">Soonest first</option>
            <option value="newest">Recently added</option>
            <option value="price">Lowest price</option>
          </select>
        </div>

        <label className="filter-check">
          <input type="checkbox" name="past" defaultChecked={params.get("past") === "true"} />
          Include past events
        </label>
      </div>

      <div className="filters-actions">
        <button type="submit" className="btn btn-primary btn-small">
          Apply filters
        </button>
        <button type="button" className="btn btn-outline btn-small" onClick={onClear}>
          Clear
        </button>
      </div>
    </form>
  );
}

function Events() {
  usePageTitle("Browse events");

  const [searchParams, setSearchParams] = useSearchParams();
  const queryString = searchParams.toString();

  // The request changes only when the address changes
  const request = useCallback(() => fetchEvents(toApiParams(new URLSearchParams(queryString))), [queryString]);
  const { data, loading, error, reload } = useFetch(request);
  const categoriesState = useFetch(fetchCategories);

  const page = Number(searchParams.get("page")) || 1;

  const goToPage = (nextPage) => {
    const next = new URLSearchParams(searchParams);
    next.set("page", String(nextPage));
    setSearchParams(next);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div>
      <section className="events-hero">
        <div className="container">
          <h1>Find your next event</h1>
          <p>Concerts, conferences, meetups and more. Filter by what matters to you.</p>
        </div>
      </section>

      <div className="container events-body">
        <FilterForm
          key={queryString}
          params={searchParams}
          categories={categoriesState.data || []}
          onApply={(next) => setSearchParams(next)}
          onClear={() => setSearchParams(new URLSearchParams())}
        />

        <PageState loading={loading} error={error} onRetry={reload} />

        {data && (
          <>
            <p className="events-count">
              {data.pagination.total} {data.pagination.total === 1 ? "event" : "events"} found
            </p>

            {data.events.length === 0 ? (
              <div className="events-empty">
                <h2>No events match your filters</h2>
                <p>Try removing a filter or searching for something else.</p>
                <button type="button" className="btn btn-primary btn-small" onClick={() => setSearchParams(new URLSearchParams())}>
                  Clear all filters
                </button>
              </div>
            ) : (
              <div className="events-grid">
                {data.events.map((event) => (
                  <EventCard key={event.id} event={event} />
                ))}
              </div>
            )}

            <Pagination page={page} totalPages={data.pagination.totalPages} onChange={goToPage} />
          </>
        )}
      </div>
    </div>
  );
}

export default Events;