import { Link, useNavigate } from "react-router-dom";
import { useFetch } from "../hooks/useFetch";
import { usePageTitle } from "../hooks/usePageTitle";
import { createEvent } from "../api/organizer";
import { fetchCategories } from "../api/events";
import EventForm from "../components/EventForm";
import PageState from "../components/PageState";
import "./Dashboard.css";

function OrganizerEventNew() {
  usePageTitle("Create event");
  const navigate = useNavigate();
  const categories = useFetch(fetchCategories);

  const handleCreate = async (body) => {
    const event = await createEvent(body);
    navigate("/organizer/events/" + event.id + "?tab=tickets", { replace: true });
  };

  return (
    <div className="container dash">
      <Link to="/organizer" className="dash-back">
        &larr; Dashboard
      </Link>
      <div className="dash-head">
        <div>
          <h1>Create event</h1>
          <p className="dash-sub">Your event starts as a draft. Add ticket types, then publish it.</p>
        </div>
      </div>

      <PageState loading={categories.loading} error={categories.error} onRetry={categories.reload} />
      {categories.data && <EventForm initial={null} categories={categories.data} onSubmit={handleCreate} submitLabel="Create event" />}
    </div>
  );
}

export default OrganizerEventNew;