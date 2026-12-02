import { Link } from "react-router-dom";
import { usePageTitle } from "../hooks/usePageTitle";
import "./Pages.css";

function NotFound() {
  usePageTitle("Page not found");

  return (
    <div className="simple-page">
      <p className="big-code">404</p>
      <h1>Page not found</h1>
      <p>The page you are looking for does not exist or was moved.</p>
      <Link to="/" className="btn btn-primary">
        Go to home
      </Link>
    </div>
  );
}

export default NotFound;