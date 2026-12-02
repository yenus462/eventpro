import { useState } from "react";
import { getErrorMessage } from "../api/client";
import { fromLocalInput, toLocalInput } from "../lib/formHelpers";
import Alert from "./Alert";
import "../pages/Dashboard.css";

// Create or edit the details of an event.
// initial = null creates a new event. onSubmit(body) must save and return a promise.
function EventForm({ initial, categories, onSubmit, submitLabel, successText }) {
  const [title, setTitle] = useState(initial ? initial.title : "");
  const [categoryId, setCategoryId] = useState(initial ? String(initial.category.id) : "");
  const [venue, setVenue] = useState(initial ? initial.venue : "");
  const [city, setCity] = useState(initial ? initial.city : "");
  const [description, setDescription] = useState(initial ? initial.description : "");
  const [imageUrl, setImageUrl] = useState(initial && initial.imageUrl ? initial.imageUrl : "");
  const [startsAt, setStartsAt] = useState(initial ? toLocalInput(initial.startsAt) : "");
  const [endsAt, setEndsAt] = useState(initial ? toLocalInput(initial.endsAt) : "");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSuccess("");

    // Quick checks for instant feedback. The server checks everything again.
    const start = fromLocalInput(startsAt);
    const end = fromLocalInput(endsAt);
    if (title.trim().length < 3) return setError("Title must be at least 3 characters.");
    if (!categoryId) return setError("Please choose a category.");
    if (venue.trim().length < 2) return setError("Please enter the venue.");
    if (city.trim().length < 2) return setError("Please enter the city.");
    if (description.trim().length < 10) return setError("The description must be at least 10 characters.");
    if (!start || !end) return setError("Please choose the start and end date and time.");
    if (new Date(end) <= new Date(start)) return setError("The event must end after it starts.");

    setError("");
    setSubmitting(true);
    try {
      await onSubmit({
        title: title.trim(),
        categoryId: Number(categoryId),
        venue: venue.trim(),
        city: city.trim(),
        description: description.trim(),
        imageUrl: imageUrl.trim() === "" ? null : imageUrl.trim(),
        startsAt: start,
        endsAt: end,
      });
      if (successText) setSuccess(successText);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form className="panel" onSubmit={handleSubmit}>
      <div className="form-grid">
        <div className="field field-wide">
          <label htmlFor="ev-title">Title</label>
          <input id="ev-title" type="text" maxLength="120" value={title} onChange={(e) => setTitle(e.target.value)} required />
        </div>

        <div className="field">
          <label htmlFor="ev-category">Category</label>
          <select id="ev-category" value={categoryId} onChange={(e) => setCategoryId(e.target.value)} required>
            <option value="">Choose...</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        <div className="field">
          <label htmlFor="ev-city">City</label>
          <input id="ev-city" type="text" maxLength="80" value={city} onChange={(e) => setCity(e.target.value)} required />
        </div>

        <div className="field field-wide">
          <label htmlFor="ev-venue">Venue</label>
          <input id="ev-venue" type="text" maxLength="120" value={venue} onChange={(e) => setVenue(e.target.value)} required />
        </div>

        <div className="field">
          <label htmlFor="ev-start">Starts</label>
          <input id="ev-start" type="datetime-local" value={startsAt} onChange={(e) => setStartsAt(e.target.value)} required />
        </div>

        <div className="field">
          <label htmlFor="ev-end">Ends</label>
          <input id="ev-end" type="datetime-local" value={endsAt} onChange={(e) => setEndsAt(e.target.value)} required />
        </div>

        <div className="field field-wide">
          <label htmlFor="ev-description">Description</label>
          <textarea
            id="ev-description"
            rows="6"
            maxLength="2000"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            required
          />
        </div>

        <div className="field field-wide">
          <label htmlFor="ev-image">Image link (optional)</label>
          <input
            id="ev-image"
            type="text"
            maxLength="500"
            placeholder="https://..."
            value={imageUrl}
            onChange={(e) => setImageUrl(e.target.value)}
          />
          <span className="field-help">Paste the web address of a picture. Without one, a coloured block is shown.</span>
        </div>
      </div>

      <Alert type="error" message={error} />
      <Alert type="success" message={success} />

      <div className="form-actions">
        <button type="submit" className="btn btn-primary" disabled={submitting}>
          {submitting ? "Saving..." : submitLabel}
        </button>
      </div>
    </form>
  );
}

export default EventForm;