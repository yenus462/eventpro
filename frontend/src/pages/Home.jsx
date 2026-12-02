import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/useAuth";
import { useFetch } from "../hooks/useFetch";
import { usePageTitle } from "../hooks/usePageTitle";
import { fetchEvents, fetchCategories } from "../api/events";
import EventCard from "../components/EventCard";
import PageState from "../components/PageState";
import Icon from "../components/Icons";
import "./Home.css";

const STEPS = [
  { icon: "search", title: "Find an event", text: "Search by name, city, date or price and pick what you like." },
  { icon: "ticket", title: "Get your tickets", text: "Choose a ticket type and check out in seconds. Payments are simulated in this demo." },
  { icon: "qr", title: "Walk in with a QR code", text: "Every ticket has its own QR code. Show it at the door and you are in." },
];

const REASONS = [
  { icon: "shield", title: "No overselling", text: "Ticket stock is protected, even when many people buy at the same moment." },
  { icon: "qr", title: "One-time QR tickets", text: "Each QR code works once, so a screenshot cannot be reused at the door." },
  { icon: "clock", title: "Cancel up to 24 hours before", text: "Plans change. Cancel an order and the tickets go back on sale." },
  { icon: "chart", title: "Built for organizers", text: "Sales, revenue and attendance numbers for every event you run." },
];

// Defined outside the component so the data is loaded once, not on every render
const loadUpcoming = () => fetchEvents({ pageSize: 6 });

function Home() {
  usePageTitle("Discover events");

  const { user } = useAuth();
  const navigate = useNavigate();
  const upcoming = useFetch(loadUpcoming);
  const categories = useFetch(fetchCategories);

  const handleSearch = (event) => {
    event.preventDefault();
    const search = String(new FormData(event.currentTarget).get("search") || "").trim();
    navigate(search ? "/events?search=" + encodeURIComponent(search) : "/events");
  };

  return (
    <div>
      <section className="hero">
        <div className="container hero-inner">
          <div className="hero-text fade-up">
            <span className="badge">Events, tickets and QR check-in</span>
            <h1>Discover events. Get your ticket. Walk in with a QR code.</h1>
            <p>
              Find concerts, conferences and meetups near you, buy tickets in seconds, and enter with a
              code that works once.
            </p>

            <form className="hero-search" onSubmit={handleSearch}>
              <Icon name="search" size={18} />
              <input type="text" name="search" placeholder="Search events, venues or cities" aria-label="Search events" maxLength="100" />
              <button type="submit" className="btn btn-accent btn-small">
                Search
              </button>
            </form>

            <div className="hero-actions">
              <Link to="/events" className="btn btn-primary">
                Browse events <Icon name="arrow" size={18} />
              </Link>
              {!user && (
                <Link to="/register" className="btn btn-outline">
                  Create free account
                </Link>
              )}
              {user && user.role === "ATTENDEE" && (
                <Link to="/my-tickets" className="btn btn-outline">
                  My tickets
                </Link>
              )}
            </div>
          </div>

          <div className="hero-art" aria-hidden="true">
            <div className="hero-ticket">
              <div className="hero-ticket-top">
                <span className="badge">Live concert</span>
                <strong>Sunset Live</strong>
                <small>Sat, 20:00 · Bahir Dar</small>
              </div>
              <div className="hero-ticket-qr">
                <Icon name="qr" size={96} />
              </div>
              <div className="hero-ticket-foot">Admit one · EP-3FA9C01B</div>
            </div>
            <div className="hero-chip hero-chip-top">
              <Icon name="check" size={16} /> Ticket confirmed
            </div>
            <div className="hero-chip hero-chip-bottom">
              <Icon name="users" size={16} /> 230 tickets left
            </div>
          </div>
        </div>
      </section>

      <section className="section container" aria-labelledby="cat-title">
        <h2 id="cat-title" className="section-title">
          Browse by category
        </h2>
        <PageState loading={categories.loading} error={categories.error} onRetry={categories.reload} />
        <div className="chips">
          {(categories.data || []).map((c) => (
            <Link key={c.id} to={"/events?categoryId=" + c.id} className="chip">
              {c.name}
            </Link>
          ))}
        </div>
      </section>

      <section className="section container" aria-labelledby="up-title">
        <div className="section-row">
          <div>
            <h2 id="up-title" className="section-title">
              Upcoming events
            </h2>
            <p className="section-sub">Happening soon. Grab your tickets before they are gone.</p>
          </div>
          <Link to="/events" className="section-link">
            View all events &rarr;
          </Link>
        </div>

        <PageState loading={upcoming.loading} error={upcoming.error} onRetry={upcoming.reload} />

        {upcoming.data && upcoming.data.events.length === 0 && (
          <p className="section-sub">No upcoming events yet. Check back soon.</p>
        )}

        <div className="home-grid">
          {(upcoming.data ? upcoming.data.events : []).map((event) => (
            <EventCard key={event.id} event={event} />
          ))}
        </div>
      </section>

      <section className="section container" aria-labelledby="how-title">
        <h2 id="how-title" className="section-title center">
          How it works
        </h2>
        <p className="section-sub center">Three steps from curious to inside the venue.</p>
        <div className="steps">
          {STEPS.map((step, index) => (
            <div className="step card" key={step.title}>
              <span className="step-number">{index + 1}</span>
              <span className="step-icon">
                <Icon name={step.icon} size={26} />
              </span>
              <h3>{step.title}</h3>
              <p>{step.text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="why" aria-labelledby="why-title">
        <div className="container">
          <h2 id="why-title" className="section-title center">
            Why EventPro
          </h2>
          <div className="why-grid">
            {REASONS.map((reason) => (
              <div className="why-card" key={reason.title}>
                <span className="why-icon">
                  <Icon name={reason.icon} size={22} />
                </span>
                <h3>{reason.title}</h3>
                <p>{reason.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {(!user || user.role === "ORGANIZER") && (
        <section className="cta container">
          <div className="cta-inner">
            <h2>Organizing an event?</h2>
            <p>Create your event, set ticket types, sell tickets and check guests in with a QR scanner.</p>
            <Link to={user ? "/organizer" : "/register"} className="btn btn-light">
              {user ? "Open your dashboard" : "Start organizing"} <Icon name="arrow" size={18} />
            </Link>
          </div>
        </section>
      )}
    </div>
  );
}

export default Home;