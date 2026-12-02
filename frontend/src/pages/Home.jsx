import { Link } from "react-router-dom";
import { usePageTitle } from "../hooks/usePageTitle";
import "./Pages.css";

function Home() {
  usePageTitle("Discover events");

  return (
    <section className="home-placeholder">
      <h1>Discover events. Get your ticket. Walk in with a QR code.</h1>
      <p>The full home page arrives in the next task.</p>
      <Link to="/events" className="btn btn-primary">
        Browse events
      </Link>
    </section>
  );
}

export default Home;